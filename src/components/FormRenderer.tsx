import React, { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  Copy,
  Lock,
  PencilLine,
  RotateCcw,
  Users,
} from 'lucide-react';
import type { FormField, FormPage, FormSchema, SubmissionRecord } from '../shared/schema.ts';
import { evaluateLogic, getNextPageIndex } from '../shared/logicEngine.ts';
import { extractUrlPrefills, resolvePipedText } from '../shared/piping.ts';
import { encryptSubmissionPayload } from '../shared/crypto.ts';
import { fieldRegistry, getRadiusClass, type RendererPluginProps } from '../core/registry.ts';
import { ApiError, api } from '../core/api.ts';
import { FormCoverStrip, FormLogoBadge } from './ui/FormCover.tsx';
import {
  EASE_OUT_EXPO,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  fireGlacialConfetti,
  isDarkHex,
  prefersReducedMotion,
} from './ui/motion.ts';

export interface FormEditSession {
  subId: string;
  token: string;
  initialData: Record<string, unknown>;
}

interface PageNavState {
  pageIdx: number;
  cardFieldIdx: number;
  direction: number;
  pageHistory: number[];
}

interface VisitContext {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referrer?: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
}

const MAX_INLINE_DATA_URL_LEN = 30 * 1024;
const DRAFT_DEBOUNCE_MS = 350;
const DEVICE_ID_KEY = 'tp_form_device_id';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isTextBlock(field: FormField): boolean {
  return field.type === 'paragraph' || field.type === 'divider';
}

function getVisibleFields(page: FormPage | undefined, hiddenIds: Set<string>): FormField[] {
  return (page?.fields ?? []).filter((f) => f.type !== 'hidden' && !hiddenIds.has(f.id));
}

function getCardFields(visibleFields: FormField[]): FormField[] {
  return visibleFields.filter((f) => f.type !== 'heading' && !isTextBlock(f));
}

function isNonEmptyDraftValue(val: unknown): boolean {
  if (val === undefined || val === null || val === '') return false;
  if (Array.isArray(val)) return val.length > 0;
  return true;
}

function sanitizeDraftValue(val: unknown): unknown {
  if (typeof val === 'string') {
    if (val.startsWith('data:') && val.length > MAX_INLINE_DATA_URL_LEN) return undefined;
    return val;
  }
  if (Array.isArray(val)) {
    const cleaned = val.map(sanitizeDraftValue).filter((item) => item !== undefined);
    return cleaned.length > 0 ? cleaned : undefined;
  }
  if (isPlainObject(val)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      if (k === 'dataUrl' && typeof v === 'string' && v.length > MAX_INLINE_DATA_URL_LEN) continue;
      const cleaned = sanitizeDraftValue(v);
      if (cleaned !== undefined) out[k] = cleaned;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
  return val;
}

function sanitizeDraftValues(values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(values)) {
    if (!isNonEmptyDraftValue(v)) continue;
    const cleaned = sanitizeDraftValue(v);
    if (cleaned !== undefined) out[k] = cleaned;
  }
  return out;
}

function filterValuesForSchema(raw: Record<string, unknown>, validFieldIds: Set<string>): Record<string, unknown> {
  const filtered: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (validFieldIds.has(k) && v !== undefined) {
      filtered[k] = v;
    }
  }
  return filtered;
}

function loadSavedDraft(
  draftKey: string,
  schema: FormSchema,
  validFieldIds: Set<string>,
): { values: Record<string, unknown>; pageIdx: number; cardFieldIdx: number; pageHistory: number[]; restored: boolean } {
  const empty = { values: {}, pageIdx: 0, cardFieldIdx: 0, pageHistory: [] as number[], restored: false };
  if (typeof window === 'undefined') return empty;
  try {
    const saved = localStorage.getItem(draftKey);
    if (!saved) return empty;
    const parsed: unknown = JSON.parse(saved);
    if (!isPlainObject(parsed)) return empty;

    const maxPageIdx = Math.max(0, schema.pages.length - 1);
    const isStructured = 'values' in parsed && isPlainObject(parsed.values) && !validFieldIds.has('values');
    const rawValues = isStructured ? (parsed.values as Record<string, unknown>) : parsed;
    const values = filterValuesForSchema(rawValues, validFieldIds);
    const rawPageIdx = isStructured && typeof parsed.pageIdx === 'number' ? Math.floor(parsed.pageIdx) : 0;
    const pageIdx = Math.min(Math.max(0, rawPageIdx), maxPageIdx);
    const rawCardIdx = isStructured && typeof parsed.cardFieldIdx === 'number' ? Math.floor(parsed.cardFieldIdx) : 0;
    const cardFieldIdx = Math.max(0, rawCardIdx);
    const pageHistory =
      isStructured && Array.isArray(parsed.pageHistory)
        ? parsed.pageHistory
            .filter((idx): idx is number => typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx <= maxPageIdx)
            .slice(-50)
        : [];
    const restored = Object.values(values).some(isNonEmptyDraftValue);
    return { values, pageIdx, cardFieldIdx, pageHistory, restored };
  } catch {
    return empty;
  }
}

function getOrCreateDeviceId(): string {
  const fallback = () =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `dev_${crypto.randomUUID()}`
      : `dev_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  if (typeof window === 'undefined') return fallback();
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.trim()) return existing.trim();
    const created = fallback();
    localStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    return fallback();
  }
}

function getOrCreateSessionId(formId: string): string {
  const create = () =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `sess_${crypto.randomUUID().slice(0, 12)}`
      : `sess_${Math.random().toString(36).slice(2, 12)}`;
  if (typeof window === 'undefined') return create();
  const key = `tp_sess_${formId}`;
  try {
    const existing = sessionStorage.getItem(key);
    if (existing && existing.trim()) return existing.trim();
    const created = create();
    sessionStorage.setItem(key, created);
    return created;
  } catch {
    return create();
  }
}

function getVisitContext(): VisitContext {
  if (typeof window === 'undefined') return { deviceType: 'desktop' };
  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get('utm_source')?.trim().slice(0, 120) || undefined;
  const utmMedium = params.get('utm_medium')?.trim().slice(0, 120) || undefined;
  const utmCampaign = params.get('utm_campaign')?.trim().slice(0, 200) || undefined;
  const rawRef = typeof document !== 'undefined' ? document.referrer?.trim().slice(0, 512) : '';
  const referrer = rawRef || undefined;
  const width = window.innerWidth;
  const deviceType: VisitContext['deviceType'] = width < 768 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop';
  return {
    ...(utmSource ? { utmSource } : {}),
    ...(utmMedium ? { utmMedium } : {}),
    ...(utmCampaign ? { utmCampaign } : {}),
    ...(referrer ? { referrer } : {}),
    deviceType,
  };
}

function shouldAutoAdvanceCard(field: FormField, val: unknown): boolean {
  if (field.type === 'rating') return typeof val === 'number' && Number.isFinite(val) && val >= 1;
  if (field.type === 'nps') return typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= 10;
  if (field.type === 'radio') {
    if (typeof val !== 'string' || !val) return false;
    if (field.meta?.allowOther) {
      const opts = field.options ?? [];
      if (
        val === '__other__' ||
        val === '其他' ||
        val.startsWith('其他:') ||
        val.startsWith('其他：') ||
        !opts.includes(val)
      ) {
        return false;
      }
    }
    return true;
  }
  return false;
}

function getRedirectUrl(url?: string): string | undefined {
  const trimmed = url?.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return;
  try {
    return new URL(trimmed).href;
  } catch {
    return;
  }
}

function formatOpenDate(openAt: string): string {
  const ts = Date.parse(openAt);
  if (!Number.isFinite(ts)) return openAt;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ts));
}

function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const hms = [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
  return days > 0 ? `${days} 天 ${hms}` : hms;
}

async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to execCommand fallback
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function findFieldWrapper(formEl: HTMLFormElement | null, fieldId: string): HTMLElement | null {
  if (!formEl) return null;
  const nodes = formEl.querySelectorAll<HTMLElement>('[data-field-id]');
  for (const node of nodes) {
    if (node.dataset.fieldId === fieldId) return node;
  }
  return null;
}

function focusElementSafely(el: HTMLElement | null, preventScroll = false) {
  if (!el) return;
  try {
    el.focus({ preventScroll });
  } catch {
    el.focus();
  }
}

const stepVariants = {
  enter: (d: number) => ({ opacity: 0, x: d * 24 }),
  center: { opacity: 1, x: 0 },
  exit: (d: number) => ({ opacity: 0, x: d * -24 }),
};

export function FormRenderer({
  schema,
  previewMode = false,
  isFull = false,
  remainingSlots = null,
  notYetOpen = false,
  accessPassword,
  optionCounts,
  editSession,
  onOpenReached,
  onSubmitted,
}: {
  schema: FormSchema;
  previewMode?: boolean;
  isFull?: boolean;
  remainingSlots?: number | null;
  notYetOpen?: boolean;
  accessPassword?: string;
  optionCounts?: Record<string, Record<string, number>>;
  editSession?: FormEditSession;
  onOpenReached?: () => void;
  onSubmitted?: (record?: SubmissionRecord) => void;
}) {
  const draftKey = `fc_draft_${schema.id}`;
  const isEditing = Boolean(editSession);
  const { settings } = schema;
  const openAtMs = settings?.openAt ? Date.parse(settings.openAt) : NaN;
  const closeAtMs = settings?.closeAt ? Date.parse(settings.closeAt) : NaN;
  const closedMessage = settings?.closedMessage || '该表单已暂停或截止收集回复';
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isNotYetOpen = notYetOpen || (Number.isFinite(openAtMs) && nowMs < openAtMs);
  const collectionClosed = () =>
    settings?.acceptingResponses === false || (Number.isFinite(closeAtMs) && Date.now() > closeAtMs);
  const isClosed = collectionClosed();
  const isCapacityFull = isFull && !isEditing;
  const isBlocked = !previewMode && (isNotYetOpen || isClosed || isCapacityFull);
  const isCardMode = schema.displayMode === 'card';
  const isE2eeActive = Boolean(schema.security?.e2eeEnabled && schema.security?.publicKeyJwk);
  const redirectUrl = previewMode || isEditing ? undefined : getRedirectUrl(settings?.redirectUrl);

  const validFieldIds = useMemo(
    () => new Set(schema.pages.flatMap((p) => p.fields.map((f) => f.id))),
    [schema.pages],
  );

  const [initialDraft] = useState(() => {
    if (previewMode) {
      return { values: {} as Record<string, unknown>, pageIdx: 0, cardFieldIdx: 0, pageHistory: [] as number[], restored: false };
    }
    if (editSession) {
      return {
        values: filterValuesForSchema(editSession.initialData, validFieldIds),
        pageIdx: 0,
        cardFieldIdx: 0,
        pageHistory: [] as number[],
        restored: false,
      };
    }
    return loadSavedDraft(draftKey, schema, validFieldIds);
  });

  const [draftValues, setDraftValues] = useState<Record<string, unknown>>(() => initialDraft.values);
  const [restoredDraft, setRestoredDraft] = useState(() => initialDraft.restored);
  const [pageState, setPageState] = useState<PageNavState>(() => ({
    pageIdx: initialDraft.pageIdx,
    cardFieldIdx: initialDraft.cardFieldIdx,
    direction: 1,
    pageHistory: initialDraft.pageHistory,
  }));
  const { pageIdx, cardFieldIdx, direction, pageHistory } = pageState;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<SubmissionRecord | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [navSeq, setNavSeq] = useState(0);

  const formRef = useRef<HTMLFormElement>(null);
  const advanceTimerRef = useRef<number | undefined>(undefined);
  const copyTimerRef = useRef<number | undefined>(undefined);
  const sessionIdRef = useRef<string>(getOrCreateSessionId(schema.id));
  const visitContextRef = useRef<VisitContext>(getVisitContext());
  const startTimeRef = useRef(Date.now());
  const fieldFocusTimeRef = useRef<Record<string, number>>({});
  const startedTrackedRef = useRef(false);
  const lastStepTrackedRef = useRef<string | null>(null);
  const lastCardTrackedRef = useRef<string | null>(null);
  const openReachedCalledRef = useRef(false);

  const [prefills] = useState(() =>
    previewMode || isEditing || typeof window === 'undefined' ? {} : extractUrlPrefills(schema, window.location.search),
  );

  const values = useMemo(() => {
    const merged = { ...prefills, ...draftValues };
    for (const { fields } of schema.pages) {
      for (const { id, type } of fields) {
        if (type === 'hidden' && Object.hasOwn(prefills, id)) merged[id] = prefills[id];
      }
    }
    return merged;
  }, [draftValues, prefills, schema.pages]);

  const evalResult = useMemo(() => evaluateLogic(schema, values), [schema, values]);
  const effectiveValues = useMemo(
    () => ({ ...values, ...evalResult.computedValues }),
    [values, evalResult.computedValues],
  );
  const pipedText = (text: string) => resolvePipedText(text, schema, effectiveValues);

  const currentPage = schema.pages[pageIdx] ?? schema.pages[0];
  const visibleFieldsOnPage = useMemo(
    () => getVisibleFields(currentPage, evalResult.hiddenFieldIds),
    [currentPage, evalResult.hiddenFieldIds],
  );
  const cardFields = useMemo(() => getCardFields(visibleFieldsOnPage), [visibleFieldsOnPage]);
  const activeCardIndex = Math.min(cardFieldIdx, Math.max(0, cardFields.length - 1));
  const activeCardField = cardFields[activeCardIndex];

  const allVisibleCardFields = useMemo(() => {
    const list: Array<{ pageIdx: number; fieldId: string }> = [];
    schema.pages.forEach((p, pIdx) => {
      const cards = getCardFields(getVisibleFields(p, evalResult.hiddenFieldIds));
      for (const f of cards) {
        list.push({ pageIdx: pIdx, fieldId: f.id });
      }
    });
    return list;
  }, [schema.pages, evalResult.hiddenFieldIds]);

  const globalCardIdx =
    isCardMode && activeCardField
      ? allVisibleCardFields.findIndex((item) => item.pageIdx === pageIdx && item.fieldId === activeCardField.id)
      : -1;
  const totalVisibleQuestions = allVisibleCardFields.length;

  const trackEvent = (event: Record<string, unknown>) => {
    if (previewMode || isEditing) return;
    void api
      .trackAnalytics([
        {
          formId: schema.id,
          sessionId: sessionIdRef.current,
          ...visitContextRef.current,
          ...event,
        },
      ])
      .catch(() => {});
  };

  // Live countdown ticker when not yet open
  useEffect(() => {
    if (previewMode || !isNotYetOpen || !Number.isFinite(openAtMs)) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (now >= openAtMs && !openReachedCalledRef.current) {
        openReachedCalledRef.current = true;
        window.clearInterval(timer);
        onOpenReached?.();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isNotYetOpen, onOpenReached, openAtMs, previewMode]);

  // Debounced draft save (350ms), stripping inline dataUrl > 30KB
  useEffect(() => {
    if (previewMode || isEditing || submitted || isBlocked) return;
    const timer = window.setTimeout(() => {
      try {
        const sanitized = sanitizeDraftValues(draftValues);
        if (Object.keys(sanitized).length === 0 && pageIdx === 0 && cardFieldIdx === 0) {
          localStorage.removeItem(draftKey);
        } else {
          localStorage.setItem(
            draftKey,
            JSON.stringify({
              values: sanitized,
              pageIdx,
              cardFieldIdx: activeCardIndex,
              pageHistory,
            }),
          );
        }
      } catch {
        // Ignore storage quota / privacy mode errors
      }
    }, DRAFT_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [activeCardIndex, cardFieldIdx, draftKey, draftValues, isBlocked, isEditing, pageHistory, pageIdx, previewMode, submitted]);

  // View analytics (once per sessionStorage tab session so refreshes don't double-count)
  useEffect(() => {
    if (previewMode || isEditing) return;
    const viewedKey = `tp_sess_viewed_${schema.id}`;
    try {
      if (sessionStorage.getItem(viewedKey) === '1') return;
      sessionStorage.setItem(viewedKey, '1');
    } catch {
      // ignore if sessionStorage unavailable
    }
    void api
      .trackAnalytics([
        {
          formId: schema.id,
          sessionId: sessionIdRef.current,
          eventType: 'view',
          ...visitContextRef.current,
        },
      ])
      .catch(() => {});
  }, [isEditing, previewMode, schema.id]);

  // Step view analytics
  useEffect(() => {
    if (previewMode || isEditing || submitted || isBlocked) return;
    const page = schema.pages[pageIdx];
    if (!page) return;
    const key = `${page.id}`;
    if (lastStepTrackedRef.current === key) return;
    lastStepTrackedRef.current = key;
    void api
      .trackAnalytics([
        {
          formId: schema.id,
          sessionId: sessionIdRef.current,
          eventType: 'step_view',
          pageId: page.id,
          ...visitContextRef.current,
        },
      ])
      .catch(() => {});
  }, [isBlocked, isEditing, pageIdx, previewMode, schema.id, schema.pages, submitted]);

  // Card view analytics (#22)
  useEffect(() => {
    if (!isCardMode || previewMode || isEditing || submitted || isBlocked || !currentPage || !activeCardField) return;
    const key = `${currentPage.id}:${activeCardField.id}`;
    if (lastCardTrackedRef.current === key) return;
    lastCardTrackedRef.current = key;
    void api
      .trackAnalytics([
        {
          formId: schema.id,
          sessionId: sessionIdRef.current,
          eventType: 'card_view',
          pageId: currentPage.id,
          fieldId: activeCardField.id,
          ...visitContextRef.current,
        },
      ])
      .catch(() => {});
  }, [activeCardField, currentPage, isBlocked, isCardMode, isEditing, previewMode, schema.id, submitted]);

  // Smooth scroll & auto-focus primary text input on card advance/back (#6)
  useEffect(() => {
    if (!isCardMode || navSeq === 0 || submitted || isBlocked) return;
    const formEl = formRef.current;
    if (formEl) {
      const rect = formEl.getBoundingClientRect();
      if (rect.top < 0 || rect.top > window.innerHeight * 0.45) {
        formEl.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      }
    }
    if (!activeCardField) return;
    const focusTimer = window.setTimeout(() => {
      const wrapper = findFieldWrapper(formRef.current, activeCardField.id);
      const primaryInput = wrapper?.querySelector<HTMLElement>(
        'input[type="text"], input[type="email"], input[type="tel"], input[type="url"], input[type="number"], textarea',
      );
      if (primaryInput) {
        focusElementSafely(primaryInput, true);
      }
    }, 240);
    return () => window.clearTimeout(focusTimer);
  }, [activeCardField, isBlocked, isCardMode, navSeq, submitted]);

  // Cleanup copy indicator timer
  useEffect(() => {
    return () => {
      window.clearTimeout(copyTimerRef.current);
      window.clearTimeout(advanceTimerRef.current);
    };
  }, []);

  // Optional thank-you redirect
  useEffect(() => {
    if (!submitted || !redirectUrl) return;
    const timer = window.setTimeout(() => window.location.assign(redirectUrl), 900);
    return () => window.clearTimeout(timer);
  }, [redirectUrl, submitted]);

  const focusInvalidField = (fieldId: string) => {
    const wrapper = findFieldWrapper(formRef.current, fieldId);
    const control =
      document.getElementById(`field_${fieldId}`) ??
      wrapper?.querySelector<HTMLElement>(
        'input:not([type="hidden"]), textarea, select, button, canvas[tabindex], [tabindex="0"]',
      ) ??
      document.getElementById(`label_${fieldId}`);
    const scrollTarget = wrapper ?? control;
    if (scrollTarget && typeof scrollTarget.scrollIntoView === 'function') {
      scrollTarget.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'center',
      });
    }
    focusElementSafely(control, true);
  };

  const isFieldRequired = (field: FormField) =>
    evalResult.requiredFieldIds.has(field.id) ||
    (field.type === 'consent' && schema.security?.gdprConsentRequired === true);

  const validateFields = (fieldsToCheck: FormField[]): boolean => {
    const nextErrors: Record<string, string> = {};
    let firstInvalidId: string | null = null;

    for (const f of fieldsToCheck) {
      if (f.type === 'heading' || isTextBlock(f)) continue;
      const plugin = fieldRegistry.get(f.type);
      if (!plugin) continue;
      const isReq = isFieldRequired(f);
      const val = evalResult.computedValues[f.id] ?? values[f.id];
      const errMsg = plugin.validate(val, f, isReq);
      if (errMsg) {
        nextErrors[f.id] = errMsg;
        if (!firstInvalidId) firstInvalidId = f.id;
        trackEvent({
          eventType: 'validation_error',
          pageId: currentPage?.id,
          fieldId: f.id,
        });
      }
    }

    setErrors(nextErrors);
    if (firstInvalidId) {
      focusInvalidField(firstInvalidId);
      return false;
    }
    return true;
  };

  const cancelAutoAdvance = () => {
    window.clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = undefined;
  };

  const handleFieldChange = (field: FormField, val: unknown, opts?: { skipAutoAdvance?: boolean }) => {
    cancelAutoAdvance();
    if (!startedTrackedRef.current && !previewMode && !isEditing) {
      startedTrackedRef.current = true;
      trackEvent({ eventType: 'start', pageId: currentPage?.id });
    }
    if (!fieldFocusTimeRef.current[field.id]) {
      fieldFocusTimeRef.current[field.id] = Date.now();
    }
    setDraftValues((prev) => ({ ...prev, [field.id]: val }));
    if (errors[field.id]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field.id];
        return copy;
      });
    }
    if (submitError) setSubmitError(null);

    if (
      !opts?.skipAutoAdvance &&
      isCardMode &&
      activeCardField?.id === field.id &&
      !submitting &&
      !submitted &&
      shouldAutoAdvanceCard(field, val)
    ) {
      const nextEval = evaluateLogic(schema, { ...values, [field.id]: val });
      const nextCards = getCardFields(getVisibleFields(currentPage, nextEval.hiddenFieldIds));
      const nextCardPos = nextCards.findIndex((c) => c.id === field.id);
      const hasMoreCardsOnPage = nextCardPos >= 0 && nextCardPos < nextCards.length - 1;
      const hasNextPage = getNextPageIndex(schema, pageIdx, nextEval) !== '__SUBMIT__';
      if (hasMoreCardsOnPage || hasNextPage) {
        advanceTimerRef.current = window.setTimeout(() => {
          advanceTimerRef.current = undefined;
          formRef.current?.requestSubmit();
        }, 260);
      }
    }
  };

  const handleFieldBlur = (field: FormField) => {
    if (previewMode || isEditing) return;
    const started = fieldFocusTimeRef.current[field.id];
    if (!started) return;
    const dur = Date.now() - started;
    trackEvent({
      eventType: 'field_blur',
      pageId: currentPage?.id,
      fieldId: field.id,
      durationMs: dur,
    });
  };

  const clearRestoredDraft = () => {
    cancelAutoAdvance();
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    setDraftValues({});
    setErrors({});
    setSubmitError(null);
    setPageState({ pageIdx: 0, cardFieldIdx: 0, direction: -1, pageHistory: [] });
    setRestoredDraft(false);
    setNavSeq((n) => n + 1);
  };

  const performSubmit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    if (previewMode) {
      setSubmittedRecord(null);
      setSubmitted(true);
      fireGlacialConfetti();
      setSubmitting(false);
      onSubmitted?.();
      return;
    }
    try {
      const mergedPayload: Record<string, unknown> = { ...values, ...evalResult.computedValues };

      if (editSession) {
        const updated = await api.updateSubmissionByReceipt(
          schema.id,
          editSession.subId,
          editSession.token,
          mergedPayload,
        );
        const recordWithToken: SubmissionRecord = { ...updated, editToken: editSession.token };
        setSubmittedRecord(recordWithToken);
        setSubmitted(true);
        fireGlacialConfetti();
        onSubmitted?.(recordWithToken);
        return;
      }

      let finalData: Record<string, unknown> = mergedPayload;
      let isEncrypted = false;
      if (isE2eeActive && schema.security.publicKeyJwk) {
        finalData = (await encryptSubmissionPayload(
          mergedPayload,
          schema.security.publicKeyJwk,
        )) as unknown as Record<string, unknown>;
        isEncrypted = true;
      }

      let consentTimestamp: string | undefined;
      let policyVersion: string | undefined;
      let paymentStatus: SubmissionRecord['paymentStatus'] = 'none';
      for (const p of schema.pages) {
        for (const f of p.fields) {
          if (f.type === 'consent' && isPlainObject(values[f.id])) {
            const c = values[f.id] as { accepted?: boolean; timestamp?: string; policyVersion?: string };
            if (c.accepted) {
              consentTimestamp = c.timestamp;
              policyVersion = c.policyVersion;
            }
          }
          if (f.type === 'payment' && isPlainObject(values[f.id])) {
            const pay = values[f.id] as { paid?: boolean; demo?: boolean; intentId?: string };
            if (pay.paid) {
              const isDemo =
                pay.demo === true ||
                f.meta?.demoMode === true ||
                schema.integrations?.stripe?.mode !== 'live' ||
                (typeof pay.intentId === 'string' && pay.intentId.startsWith('pi_demo_'));
              paymentStatus = isDemo ? 'demo' : 'paid';
            }
          }
        }
      }

      const durationMs = Date.now() - startTimeRef.current;
      const deviceId = getOrCreateDeviceId();

      const record = await api.submitForm(
        schema.id,
        {
          isEncrypted,
          data: finalData,
          honeypot,
          durationMs,
          paymentStatus,
          consentTimestamp,
          policyVersion,
          deviceId,
          ...visitContextRef.current,
        },
        accessPassword,
      );

      trackEvent({ eventType: 'submit', durationMs });
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // Storage may be unavailable even when the submission succeeded.
      }

      setRestoredDraft(false);
      setSubmittedRecord(record);
      setSubmitted(true);
      fireGlacialConfetti();
      onSubmitted?.(record);
    } catch (err) {
      if (err instanceof ApiError && isPlainObject(err.details)) {
        const rawFieldErrors = err.details.fieldErrors;
        if (isPlainObject(rawFieldErrors)) {
          const mapped: Record<string, string> = {};
          for (const [k, v] of Object.entries(rawFieldErrors)) {
            if (typeof v === 'string' && validFieldIds.has(k)) mapped[k] = v;
          }
          const firstKey = Object.keys(mapped)[0];
          if (firstKey) {
            setErrors(mapped);
            focusInvalidField(firstKey);
          }
        }
      }
      setSubmitError(err instanceof Error ? err.message : '提交失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextOrSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    cancelAutoAdvance();
    if (submitting || submitted) return;
    if (!previewMode && collectionClosed()) {
      setSubmitError(closedMessage);
      return;
    }

    if (isCardMode && activeCardField) {
      if (!validateFields([activeCardField])) return;
      if (activeCardIndex < cardFields.length - 1) {
        setPageState((s) => ({ ...s, cardFieldIdx: activeCardIndex + 1, direction: 1 }));
        setNavSeq((n) => n + 1);
        return;
      }
    } else {
      if (!validateFields(visibleFieldsOnPage)) return;
    }

    const next = getNextPageIndex(schema, pageIdx, evalResult);
    if (next === '__SUBMIT__') {
      await performSubmit();
    } else {
      setPageState((s) => ({
        pageIdx: next,
        cardFieldIdx: 0,
        direction: next >= s.pageIdx ? 1 : -1,
        pageHistory: next !== s.pageIdx ? [...s.pageHistory.slice(-99), s.pageIdx] : s.pageHistory,
      }));
      setNavSeq((n) => n + 1);
    }
  };

  const handleBack = () => {
    cancelAutoAdvance();
    setErrors({});
    setSubmitError(null);
    if (isCardMode && activeCardIndex > 0) {
      setPageState((s) => ({ ...s, cardFieldIdx: activeCardIndex - 1, direction: -1 }));
      setNavSeq((n) => n + 1);
      return;
    }
    if (pageHistory.length > 0 || pageIdx > 0) {
      const prevPageIdx = pageHistory.length > 0 ? pageHistory[pageHistory.length - 1] : pageIdx - 1;
      const nextHistory = pageHistory.length > 0 ? pageHistory.slice(0, -1) : [];
      const prevCardFields = isCardMode
        ? getCardFields(getVisibleFields(schema.pages[prevPageIdx], evalResult.hiddenFieldIds))
        : [];
      setPageState({
        pageIdx: prevPageIdx,
        cardFieldIdx: isCardMode ? Math.max(0, prevCardFields.length - 1) : 0,
        direction: -1,
        pageHistory: nextHistory,
      });
      setNavSeq((n) => n + 1);
    }
  };

  const handleCardKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    const formElement = formRef.current;
    const focused = document.activeElement;
    if (!formElement || (focused && focused !== document.body && !formElement.contains(focused))) return;
    if (focused instanceof HTMLElement && focused.isContentEditable) return;
    if (focused?.tagName === 'TEXTAREA') return;

    if (event.key === 'Enter') {
      event.preventDefault();
      if (!event.shiftKey && !event.repeat && !submitting) formElement.requestSubmit();
      return;
    }

    if (!activeCardField || submitting || event.repeat || focused?.tagName === 'SELECT') return;
    if (focused instanceof HTMLInputElement && focused.type !== 'checkbox' && focused.type !== 'radio') return;

    let answer: string | string[] | number;
    const { type, options, meta, id } = activeCardField;
    if ((type === 'radio' || type === 'checkbox') && /^[a-z]$/i.test(event.key)) {
      const option = options?.[event.key.toUpperCase().charCodeAt(0) - 65];
      if (option === undefined) return;
      if (type === 'checkbox') {
        const current = values[id];
        const selected = Array.isArray(current) ? current.map(String) : [];
        answer = selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option];
      } else {
        answer = option;
      }
    } else if (type === 'rating' && /^[1-9]$/.test(event.key) && Number(event.key) <= (meta?.maxRating ?? 5)) {
      answer = Number(event.key);
    } else if (type === 'nps' && /^[0-9]$/.test(event.key)) {
      answer = Number(event.key);
    } else {
      return;
    }

    event.preventDefault();
    handleFieldChange(activeCardField, answer, { skipAutoAdvance: true });
    if (type !== 'checkbox' && shouldAutoAdvanceCard(activeCardField, answer)) {
      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = undefined;
        formRef.current?.requestSubmit();
      }, 220);
    }
  });

  useEffect(() => {
    if (!isCardMode || submitted || submitting || isBlocked || !currentPage) return;
    const onKeyDown = (event: KeyboardEvent) => handleCardKeyDown(event);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      cancelAutoAdvance();
    };
  }, [isCardMode, isBlocked, submitted, submitting, currentPage, activeCardField?.id, activeCardIndex]);

  const fontClass =
    schema.theme.fontFamily === 'serif'
      ? 'font-serif'
      : schema.theme.fontFamily === 'mono'
        ? 'font-mono'
        : 'font-sans';

  const progressPct =
    isCardMode && totalVisibleQuestions > 0 && globalCardIdx >= 0
      ? Math.round(((globalCardIdx + 1) / totalVisibleQuestions) * 100)
      : Math.round(((pageIdx + 1) / Math.max(1, schema.pages.length)) * 100);
  const isLastStep =
    getNextPageIndex(schema, pageIdx, evalResult) === '__SUBMIT__' &&
    (!isCardMode || activeCardIndex >= cardFields.length - 1);

  const isDarkSurface = isDarkHex(schema.theme.surfaceColor);
  const primaryTextOnAccent = isDarkHex(schema.theme.accentColor) ? '#FFFFFF' : '#121A2B';
  const borderHairline = isDarkSurface ? 'border-white/15' : 'border-[#BFD3EE]/70';
  const errTextClass = isDarkSurface ? 'text-[#F87171]' : 'text-[#DC2626]';
  const surfaceGlassClass = isDarkSurface
    ? 'border-white/15 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_26px_64px_-22px_rgba(2,6,23,0.78)]'
    : 'border-[#BFD3EE]/75 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_2px_6px_rgba(15,23,42,0.04),0_26px_60px_-24px_rgba(30,64,175,0.18)]';
  const surfaceStyle: React.CSSProperties = {
    backgroundColor: schema.theme.surfaceColor,
    backgroundImage: isDarkSurface
      ? 'linear-gradient(180deg, rgba(147, 197, 253, 0.08) 0%, rgba(19, 28, 46, 0) 24%)'
      : 'linear-gradient(180deg, rgba(255, 255, 255, 0.5) 0%, rgba(238, 244, 255, 0.16) 100%)',
    color: schema.theme.textColor,
  };

  const canResubmit =
    previewMode ||
    (!isEditing &&
      settings?.allowResubmit !== false &&
      (!settings?.limitOnePerUser || settings.limitOnePerUser === 'none'));

  if (submitted) {
    const receiptValue = submittedRecord?.receiptCode || submittedRecord?.id;
    const editHref =
      submittedRecord?.editToken && !submittedRecord.isEncrypted && typeof window !== 'undefined'
        ? `${window.location.pathname}?edit=${encodeURIComponent(submittedRecord.id)}&token=${encodeURIComponent(submittedRecord.editToken)}`
        : null;

    const handleCopyReceipt = async () => {
      if (!receiptValue) return;
      if (await copyText(receiptValue)) {
        setCopiedReceipt(true);
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => setCopiedReceipt(false), 1800);
      }
    };

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_SNAPPY}
        className={`mx-auto w-full max-w-xl overflow-hidden border p-8 text-center ${surfaceGlassClass} ${getRadiusClass(schema.theme.borderRadius)} ${fontClass}`}
        style={surfaceStyle}
      >
        <div className="relative mx-auto mb-5 flex h-28 w-28 items-center justify-center">
          <motion.span
            aria-hidden="true"
            animate={{ scale: [1, 1.12, 1], opacity: [0.45, 0.85, 0.45] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -inset-3 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(96, 165, 250, 0.42) 0%, rgba(147, 197, 253, 0) 70%)',
            }}
          />
          <motion.span
            aria-hidden="true"
            animate={{ scale: [1, 1.05, 1], opacity: [0.55, 0.9, 0.55] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -inset-1 rounded-full border border-[#93C5FD]/80"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.78 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={SPRING_SNAPPY}
            className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#F8FBFF] via-[#E5F0FF] to-[#DBEAFE] ring-1 ring-[#93C5FD]/85 shadow-[0_0_28px_rgba(59,130,246,0.32)]"
          >
            <img
              src="/brand/frosted/tp-orb.webp"
              alt="Submitted"
              width={96}
              height={96}
              className="h-full w-full scale-[1.2] object-contain"
            />
          </motion.div>
        </div>
        <h2 className="text-xl font-bold tracking-[-0.02em]">
          {isEditing ? '修改已保存' : pipedText(schema.thankYouTitle)}
        </h2>
        {!isEditing && schema.thankYouMessage && (
          <p className="mt-2 text-sm opacity-75">{pipedText(schema.thankYouMessage)}</p>
        )}

        {receiptValue && !previewMode && (
          <div
            className={`mx-auto mt-5 inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs ${
              isDarkSurface
                ? 'border-white/15 bg-white/5 text-white/90'
                : 'border-[#BFD3EE]/85 bg-[#F5F8FD]/90 text-[#121A2B]'
            }`}
          >
            <span className="opacity-65">回执码</span>
            <code className="max-w-[200px] truncate font-mono font-semibold tracking-wide tabular-nums">
              {receiptValue}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyReceipt()}
              aria-label="复制回执编号"
              className={`inline-flex min-h-11 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium transition-colors sm:min-h-7 ${
                isDarkSurface
                  ? 'border-white/20 hover:bg-white/10'
                  : 'border-[#BFD3EE]/80 bg-white/90 hover:border-[#3B82F6] hover:text-[#1D4ED8]'
              }`}
            >
              {copiedReceipt ? <Check className="size-3.5 text-[#059669]" /> : <Copy className="size-3.5" />}
              <span>{copiedReceipt ? '已复制' : '复制'}</span>
            </button>
          </div>
        )}

        {redirectUrl ? (
          <p role="status" className="mt-6 text-xs opacity-75">
            即将跳转…
          </p>
        ) : (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {editHref && !previewMode && (
              <a
                href={editHref}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 text-xs font-medium transition-colors ${
                  isDarkSurface
                    ? 'border-[#60A5FA]/40 bg-[#1E3A8A]/30 text-[#E0F2FE] hover:bg-[#1E3A8A]/45'
                    : 'border-[#93C5FD]/85 bg-[#EFF6FF]/90 text-[#1D4ED8] hover:border-[#3B82F6] hover:bg-[#DBEAFE]/70'
                }`}
              >
                <PencilLine className="h-3.5 w-3.5" />
                修改内容
              </a>
            )}
            {canResubmit && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={SPRING_SNAPPY}
                onClick={() => {
                  setDraftValues({});
                  setErrors({});
                  setSubmitError(null);
                  setSubmittedRecord(null);
                  setRestoredDraft(false);
                  setPageState({ pageIdx: 0, cardFieldIdx: 0, direction: 1, pageHistory: [] });
                  setSubmitted(false);
                  startedTrackedRef.current = false;
                  lastStepTrackedRef.current = null;
                  lastCardTrackedRef.current = null;
                  startTimeRef.current = Date.now();
                }}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-5 text-xs font-medium transition-colors ${borderHairline} ${
                  isDarkSurface ? 'hover:bg-white/10' : 'hover:border-[#3B82F6] hover:bg-[#EFF6FF]/70'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                再填一份
              </motion.button>
            )}
          </div>
        )}
      </motion.div>
    );
  }

  if (!previewMode && isNotYetOpen) {
    const remainingMs = Number.isFinite(openAtMs) ? Math.max(0, openAtMs - nowMs) : null;
    return (
      <section
        role="status"
        className={`mx-auto w-full max-w-xl overflow-hidden border text-center ${surfaceGlassClass} ${getRadiusClass(schema.theme.borderRadius)} ${fontClass}`}
        style={surfaceStyle}
      >
        <FormCoverStrip cover={schema.cover} />
        <div className="p-8">
          {schema.cover?.logoVisible && (
            <div className="flex justify-center">
              <FormLogoBadge logoUrl={schema.cover?.logoUrl} />
            </div>
          )}
          <div
            className={`mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-2xl border ${
              isDarkSurface
                ? 'border-[#60A5FA]/35 bg-[#1E3A8A]/35 text-[#93C5FD]'
                : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]'
            }`}
          >
            <CalendarClock className="size-5" />
          </div>
          <h1 className="text-xl font-bold tracking-[-0.02em]">{pipedText(schema.title)}</h1>
          <p className="mt-2 text-sm opacity-75">
            {settings?.openAt ? `${formatOpenDate(settings.openAt)} 开放` : '暂未开放'}
          </p>
          {remainingMs !== null && remainingMs > 0 && (
            <div
              className={`mt-4 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-xs font-semibold tabular-nums ${
                isDarkSurface
                  ? 'border-white/15 bg-white/5 text-[#E0F2FE]'
                  : 'border-[#BFD3EE]/85 bg-[#F5F8FD] text-[#1D4ED8]'
              }`}
            >
              <span>距离开放</span>
              <span>{formatCountdown(remainingMs)}</span>
            </div>
          )}
        </div>
      </section>
    );
  }

  if (!previewMode && isClosed) {
    return (
      <section
        role="status"
        className={`mx-auto w-full max-w-xl overflow-hidden border text-center ${surfaceGlassClass} ${getRadiusClass(schema.theme.borderRadius)} ${fontClass}`}
        style={surfaceStyle}
      >
        <FormCoverStrip cover={schema.cover} />
        <div className="p-8">
          {schema.cover?.logoVisible && (
            <div className="flex justify-center">
              <FormLogoBadge logoUrl={schema.cover?.logoUrl} />
            </div>
          )}
          <h1 className="text-xl font-bold tracking-[-0.02em]">{pipedText(schema.title)}</h1>
          <p className="mt-2 text-sm opacity-75">{closedMessage}</p>
        </div>
      </section>
    );
  }

  if (!previewMode && isCapacityFull) {
    return (
      <section
        role="status"
        className={`mx-auto w-full max-w-xl overflow-hidden border text-center ${surfaceGlassClass} ${getRadiusClass(schema.theme.borderRadius)} ${fontClass}`}
        style={surfaceStyle}
      >
        <FormCoverStrip cover={schema.cover} />
        <div className="p-8">
          {schema.cover?.logoVisible && (
            <div className="flex justify-center">
              <FormLogoBadge logoUrl={schema.cover?.logoUrl} />
            </div>
          )}
          <div
            className={`mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-2xl border ${
              isDarkSurface
                ? 'border-amber-400/35 bg-amber-950/40 text-amber-300'
                : 'border-amber-200 bg-amber-50 text-amber-600'
            }`}
          >
            <Users className="size-5" />
          </div>
          <h1 className="text-xl font-bold tracking-[-0.02em]">{pipedText(schema.title)}</h1>
          <p className="mt-2 text-sm font-medium">名额已满</p>
        </div>
      </section>
    );
  }

  if (!currentPage) return null;

  const previousCard = cardFields[activeCardIndex - 1];
  const nextCard = cardFields[activeCardIndex + 1];
  const activeVisibleIdx = activeCardField ? visibleFieldsOnPage.indexOf(activeCardField) : -1;

  // Nearest preceding heading block above active card field (#6)
  let precedingHeading: FormField | null = null;
  if (isCardMode && activeVisibleIdx > 0) {
    for (let i = activeVisibleIdx - 1; i >= 0; i--) {
      if (visibleFieldsOnPage[i].type === 'heading') {
        precedingHeading = visibleFieldsOnPage[i];
        break;
      }
    }
  }

  const fieldsToRender =
    isCardMode && activeCardField
      ? visibleFieldsOnPage
          .slice(
            previousCard ? visibleFieldsOnPage.indexOf(previousCard) + 1 : 0,
            nextCard ? activeVisibleIdx + 1 : undefined,
          )
          .filter((field) => field === activeCardField || isTextBlock(field))
      : visibleFieldsOnPage;

  const errorEntries = fieldsToRender
    .filter((f) => Boolean(errors[f.id]))
    .map((f) => ({ id: f.id, label: f.label, message: errors[f.id] }));

  const previewBannerMessage = previewMode
    ? settings?.acceptingResponses === false
      ? '预览模式 · 已暂停收集'
      : Number.isFinite(closeAtMs) && Date.now() > closeAtMs
        ? '预览模式 · 已截止收集'
        : isNotYetOpen
          ? '预览模式 · 尚未开放'
          : isCapacityFull
            ? '预览模式 · 名额已满'
            : null
    : null;

  const canGoBack = pageHistory.length > 0 || pageIdx > 0 || (isCardMode && activeCardIndex > 0);

  return (
    <form
      ref={formRef}
      noValidate
      data-form-id={schema.id}
      data-preview={previewMode ? '1' : '0'}
      onSubmit={handleNextOrSubmit}
      className={`mx-auto w-full max-w-2xl overflow-hidden border ${surfaceGlassClass} ${getRadiusClass(schema.theme.borderRadius)} ${fontClass}`}
      style={surfaceStyle}
    >
      {previewBannerMessage && (
        <div
          role="status"
          className="flex items-center justify-center gap-1.5 border-b border-amber-300/70 bg-amber-50/95 px-4 py-2 text-xs font-medium text-amber-900"
        >
          <AlertCircle className="size-3.5 shrink-0 text-amber-600" />
          <span>{previewBannerMessage}</span>
        </div>
      )}

      {isEditing && !previewMode && (
        <div
          role="status"
          className={`flex items-center justify-center gap-1.5 border-b px-4 py-2 text-xs font-medium ${
            isDarkSurface
              ? 'border-[#60A5FA]/35 bg-[#1E3A8A]/45 text-[#E0F2FE]'
              : 'border-[#BFDBFE] bg-[#EFF6FF]/95 text-[#1D4ED8]'
          }`}
        >
          <PencilLine className="size-3.5 shrink-0" />
          <span>修改模式</span>
        </div>
      )}

      {restoredDraft && !previewMode && !isEditing && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 border-b px-4 py-1.5 text-xs sm:px-6 ${
            isDarkSurface
              ? 'border-[#60A5FA]/30 bg-[#1E3A8A]/35 text-[#E0F2FE]'
              : 'border-[#BFD3EE]/80 bg-[#EFF6FF]/85 text-[#121A2B]'
          }`}
        >
          <span className="font-medium">已恢复草稿</span>
          <button
            type="button"
            onClick={clearRestoredDraft}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-lg px-2.5 text-xs font-semibold transition-colors sm:min-h-7 ${
              isDarkSurface
                ? 'text-[#93C5FD] hover:bg-white/10'
                : 'text-[#2563EB] hover:bg-[#DBEAFE]/80 hover:text-[#1D4ED8]'
            }`}
          >
            清除
          </button>
        </div>
      )}

      <FormCoverStrip cover={schema.cover} />

      {schema.settings?.showProgressBar !== false && (
        <div className={`h-[3px] w-full ${isDarkSurface ? 'bg-white/10' : 'bg-[#DBEAFE]/70'}`}>
          <motion.div
            className="h-full w-full shadow-[0_0_10px_rgba(96,165,250,0.45)]"
            style={{
              transformOrigin: 'left center',
              background:
                schema.theme.presetId === 'tp-frosted' || schema.theme.presetId === 'glacial-mist'
                  ? `linear-gradient(90deg, ${schema.theme.accentColor}, #60A5FA)`
                  : schema.theme.accentColor,
            }}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: progressPct / 100 }}
            transition={SPRING_SMOOTH}
          />
        </div>
      )}

      <div className={`border-b px-6 py-6 md:px-8 ${borderHairline}`}>
        {schema.cover?.logoVisible && <FormLogoBadge logoUrl={schema.cover?.logoUrl} />}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold tracking-[-0.02em]">{pipedText(schema.title)}</h1>
          <div className="flex flex-wrap items-center gap-1.5">
            {isCardMode && totalVisibleQuestions > 0 && globalCardIdx >= 0 && (
              <span
                aria-label={`第 ${globalCardIdx + 1} 题，共 ${totalVisibleQuestions} 题`}
                className={`inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums backdrop-blur-sm ${
                  isDarkSurface
                    ? 'border-white/20 bg-white/10 text-white'
                    : 'border-[#BFD3EE]/85 bg-[#F5F8FD]/90 text-[#121A2B]'
                }`}
              >
                {String(globalCardIdx + 1).padStart(2, '0')} / {String(totalVisibleQuestions).padStart(2, '0')}
              </span>
            )}
            {typeof remainingSlots === 'number' && remainingSlots > 0 && !isEditing && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium tabular-nums ${
                  isDarkSurface
                    ? 'border-white/15 bg-white/5 text-white/85'
                    : 'border-[#BFD3EE]/80 bg-[#F5F8FD] text-[#475569]'
                }`}
              >
                剩余 {remainingSlots} 名额
              </span>
            )}
            {isE2eeActive && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium backdrop-blur-sm ${
                  isDarkSurface
                    ? 'border-[#60A5FA]/35 bg-[#1E3A8A]/35 text-[#E0F2FE]'
                    : 'border-[#BFD3EE]/80 bg-[#EFF6FF]/85 text-[#121A2B]'
                }`}
              >
                <Lock className="h-3 w-3 text-[#2563EB]" />
                已加密
              </span>
            )}
          </div>
        </div>
        {schema.description && <p className="mt-1.5 text-sm opacity-75">{pipedText(schema.description)}</p>}
        {schema.pages.length > 1 && (
          <div className="mt-3 flex items-center gap-2 text-xs tabular-nums opacity-75">
            <span className="font-mono">
              {String(pageIdx + 1).padStart(2, '0')} / {String(schema.pages.length).padStart(2, '0')}
            </span>
            <span>·</span>
            <span className="font-medium">{currentPage.title}</span>
          </div>
        )}
      </div>

      <fieldset disabled={submitting} className="p-6 md:p-8">
        {schema.security.honeypotEnabled && (
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="fc_hp_website">Website</label>
            <input
              id="fc_hp_website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>
        )}

        {errorEntries.length >= 2 && (
          <div
            role="alert"
            aria-live="polite"
            className={`mb-5 border p-3.5 text-xs ${
              isDarkSurface
                ? 'border-red-500/40 bg-red-950/45 text-red-200'
                : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
            } ${getRadiusClass(schema.theme.borderRadius)}`}
          >
            <div className={`mb-1.5 flex items-center gap-1.5 font-semibold ${errTextClass}`}>
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="tabular-nums">{errorEntries.length} 项待修正</span>
            </div>
            <ul className="list-disc space-y-1 pl-5">
              {errorEntries.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => focusInvalidField(item.id)}
                    className={`min-h-[44px] py-1 text-left underline underline-offset-2 sm:min-h-0 sm:py-0 ${
                      isDarkSurface
                        ? 'decoration-red-400/50 hover:text-white'
                        : 'decoration-[#DC2626]/40 hover:text-[#7F1D1D]'
                    }`}
                  >
                    <span className="font-medium">{item.label}</span>：{item.message}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={`${pageIdx}_${activeCardIndex}`}
            custom={direction}
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
            className="grid grid-cols-12 gap-5"
          >
            {precedingHeading && (
              <div className={`col-span-12 border-b pb-2.5 ${borderHairline}`}>
                <h2 className="text-sm font-semibold tracking-[-0.01em] opacity-90">
                  {pipedText(precedingHeading.label)}
                </h2>
                {precedingHeading.meta?.subtitle && (
                  <p className="mt-0.5 text-xs opacity-65">{pipedText(precedingHeading.meta.subtitle)}</p>
                )}
              </div>
            )}

            {fieldsToRender.length === 0 ? (
              <div className="col-span-12 py-6 text-center text-xs opacity-45">—</div>
            ) : (
              fieldsToRender.map((field) => {
                const plugin = fieldRegistry.get(field.type);
                if (!plugin) return null;
                const RendererView = plugin.RendererView as React.ComponentType<
                  RendererPluginProps & {
                    formId?: string;
                    previewMode?: boolean;
                    optionCounts?: Record<string, number>;
                    allValues?: Record<string, unknown>;
                  }
                >;
                const isReq = isFieldRequired(field);
                const error = errors[field.id];
                const colSpan = !isCardMode && field.width === 'half' ? 'col-span-12 sm:col-span-6' : 'col-span-12';
                const fieldCounts = optionCounts?.[field.id];

                let renderField = field;
                if (field.type === 'paragraph' || field.type === 'heading') {
                  renderField = { ...field, label: pipedText(field.label) };
                } else if (field.type === 'payment' && field.meta?.amountFieldId) {
                  const rawAmount =
                    evalResult.computedValues[field.meta.amountFieldId] ?? values[field.meta.amountFieldId];
                  const numAmount = Number(rawAmount);
                  if (
                    rawAmount !== undefined &&
                    rawAmount !== null &&
                    rawAmount !== '' &&
                    Number.isFinite(numAmount) &&
                    numAmount >= 0
                  ) {
                    renderField = {
                      ...field,
                      meta: { ...field.meta, price: Math.round(numAmount * 100) / 100 },
                    };
                  }
                }

                return (
                  <div
                    key={field.id}
                    data-field-id={field.id}
                    data-option-counts={fieldCounts ? JSON.stringify(fieldCounts) : undefined}
                    className={colSpan}
                  >
                    {field.type !== 'heading' && !isTextBlock(field) && (
                      <label
                        id={`label_${field.id}`}
                        htmlFor={`field_${field.id}`}
                        tabIndex={-1}
                        className="mb-1.5 block text-sm font-medium focus:outline-none"
                      >
                        {pipedText(field.label)}
                        {isReq && <span className={`ml-1 ${errTextClass}`}>*</span>}
                      </label>
                    )}

                    {field.meta?.description && (
                      <p className="mb-2 break-words text-sm opacity-75">{pipedText(field.meta.description)}</p>
                    )}
                    <RendererView
                      field={renderField}
                      value={values[field.id]}
                      computedValue={evalResult.computedValues[field.id]}
                      error={error}
                      required={isReq}
                      theme={schema.theme}
                      showKeyHints={isCardMode}
                      formId={schema.id}
                      previewMode={previewMode}
                      optionCounts={fieldCounts}
                      allValues={effectiveValues}
                      onChange={(val) => handleFieldChange(field, val)}
                      onBlur={() => handleFieldBlur(field)}
                    />

                    {error && (
                      <p id={`err_${field.id}`} role="alert" className={`mt-1.5 text-xs font-medium ${errTextClass}`}>
                        {error}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </motion.div>
        </AnimatePresence>

        {submitError && (
          <div
            role="alert"
            className={`mt-4 rounded-md px-3.5 py-2.5 text-xs ${
              isDarkSurface ? 'border border-red-500/40 bg-red-950/45 text-red-200' : 'bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {submitError}
          </div>
        )}

        <div className={`mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-5 ${borderHairline}`}>
          {canGoBack ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              transition={SPRING_SNAPPY}
              onClick={handleBack}
              className={`inline-flex min-h-[44px] items-center gap-2 border px-4 text-sm font-medium transition-colors ${borderHairline} ${
                isDarkSurface ? 'hover:bg-white/10' : 'hover:bg-black/5'
              } ${getRadiusClass(schema.theme.borderRadius)}`}
            >
              <ArrowLeft className="h-4 w-4" />
              上一步
            </motion.button>
          ) : (
            <div />
          )}

          <div className="ml-auto flex flex-wrap items-center justify-end gap-2.5">
            {errorEntries.length > 0 && (
              <button
                type="button"
                role="status"
                aria-live="polite"
                onClick={() => focusInvalidField(errorEntries[0].id)}
                className={`inline-flex min-h-[44px] items-center gap-1 rounded-full border px-3 text-xs font-medium tabular-nums transition-colors sm:min-h-8 ${
                  isDarkSurface
                    ? 'border-red-500/40 bg-red-950/45 text-red-200 hover:bg-red-950/65'
                    : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2]'
                }`}
              >
                <AlertCircle className="size-3.5 shrink-0" />
                <span>{errorEntries.length} 项待填</span>
              </button>
            )}

            <motion.button
              type="submit"
              disabled={submitting}
              whileTap={{ scale: 0.98 }}
              transition={SPRING_SNAPPY}
              style={
                schema.theme.buttonStyle === 'outline'
                  ? { borderColor: schema.theme.accentColor, color: schema.theme.accentColor, borderWidth: 1.5 }
                  : {
                      backgroundColor: schema.theme.accentColor,
                      color: primaryTextOnAccent,
                      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 8px 20px -10px rgba(37, 99, 235, 0.55)',
                    }
              }
              className={`inline-flex min-h-[44px] items-center gap-2 px-5 text-sm font-semibold transition-opacity hover:opacity-92 disabled:opacity-50 ${getRadiusClass(schema.theme.borderRadius)}`}
            >
              <span>
                {submitting
                  ? isEditing
                    ? '保存中...'
                    : '提交中...'
                  : isLastStep
                    ? isEditing
                      ? '保存修改'
                      : schema.submitLabel
                    : '下一步'}
              </span>
              {!isLastStep && <ArrowRight className="h-4 w-4" />}
            </motion.button>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
