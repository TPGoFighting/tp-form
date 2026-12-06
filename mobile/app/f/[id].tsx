import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, ChevronLeft } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppModalSheet, CeramicCard, PillButton, PressScale, StageBackground } from '@/components/UiPrimitives';
import { SignaturePad } from '@/components/SignaturePad';
import { api, ApiError, apiAssetUrl, brandAiCopy } from '@/lib/api';
import { brandImages } from '@/lib/assets';
import { readLocal, removeLocal, scopedKey, writeLocal } from '@/lib/storage';
import { evaluateLogic, getNextPageIndex } from '@/shared/logicEngine';
import { extractUrlPrefills, formatFieldValueForPiping, resolvePipedText } from '@/shared/piping';
import type { EncryptedEnvelope, FormField, FormSchema, PublicFormPayload, SubmissionRecord, UploadedFileRef } from '@/shared/schema';
import { hydrateDevMode, resolveApiBase } from '@/stores/devModeStore';
import { useAiStore } from '@/stores/aiStore';
import { useEditorStore } from '@/stores/editorStore';
import { useToastStore } from '@/stores/toastStore';
import { colors, hairlineWidth } from '@/theme/tokens';
import { coverSource, Input, report, studioId, Toggle, ui } from '../studio/[id]/_layout';

type Answers = Record<string, unknown>;
type Position = { page: number; card: number };
type Draft = { version: number; answers: Answers; trail: Position[]; position: Position; privacy: boolean };
const first: Position = { page: 0, card: 0 };
const structure = new Set(['heading', 'paragraph', 'divider']);
const deviceKey = 'tp-mobile-respondent-device';
let deviceTask: Promise<string> | undefined;

function deviceId() {
  return deviceTask ??= readLocal<string>(deviceKey).then(async (existing) => {
    if (existing) return existing;
    const id = studioId('device');
    await writeLocal(deviceKey, id).catch(() => {});
    return id;
  });
}

function isRecord(value: unknown): value is Answers {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function base64(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}

async function encryptSubmissionPayload(payload: Answers, publicKey: JsonWebKey): Promise<EncryptedEnvelope> {
  const subtle = globalThis.crypto.subtle;
  const rsa = await subtle.importKey('jwk', publicKey, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const key = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const [ciphertext, rawKey] = await Promise.all([
    subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(payload))),
    subtle.exportKey('raw', key),
  ]);
  const wrappedKey = await subtle.encrypt({ name: 'RSA-OAEP' }, rsa, rawKey);
  return { alg: 'RSA-OAEP+AES-256-GCM', iv: base64(iv), ciphertext: base64(new Uint8Array(ciphertext)), encryptedKey: base64(new Uint8Array(wrappedKey)) };
}

function validDate(text: string) {
  try { return /^\d{4}-\d{2}-\d{2}$/.test(text) && new Date(text).toISOString().slice(0, 10) === text; }
  catch { return false; }
}

function validate(field: FormField, value: unknown, required: boolean) {
  const rules = field.validation;
  const missing = value === undefined || value === null || (typeof value === 'string' && !value.trim())
    || (Array.isArray(value) && !value.length) || (field.type === 'consent' && isRecord(value) && value.accepted !== true);
  const invalid = (message: string) => rules?.message || `「${field.label}」${message}`;
  if (missing) return required || (field.type === 'checkbox' && (rules?.minSelected ?? 0) > 0) ? invalid('为必填项') : '';
  const text = typeof value === 'string' ? value : '';
  switch (field.type) {
    case 'date': return validDate(text) ? '' : invalid('请输入有效日期');
    case 'time': return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(text) ? '' : invalid('请输入有效时间');
    case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? '' : invalid('请输入有效邮箱');
    case 'phone': return /^[\d+\- ]{7,20}$/.test(text) && /\d/.test(text) && (!/^1\d{10}$/.test(text) || /^1[3-9]\d{9}$/.test(text)) ? '' : invalid('请输入有效电话号码');
    case 'url':
      try { if (['http:', 'https:'].includes(new URL(text).protocol)) return ''; } catch {}
      return invalid('请输入有效链接');
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) && value >= (rules?.min ?? -Infinity) && value <= (rules?.max ?? Infinity) ? '' : invalid('请输入符合范围的数字');
    case 'short_text': case 'long_text':
      if (text.length < (rules?.minLength ?? 0) || text.length > (rules?.maxLength ?? Infinity)) return invalid('字数不符合要求');
      return '';
    case 'checkbox':
      return Array.isArray(value) && value.length >= (rules?.minSelected ?? 0) && value.length <= (rules?.maxSelected ?? Infinity)
        && value.every((item) => typeof item === 'string' && (field.meta?.allowOther || field.options?.includes(item))) ? '' : invalid('请选择符合要求的选项');
    case 'radio': case 'select':
      return text && (field.meta?.allowOther || field.options?.includes(text)) ? '' : invalid('请选择有效选项');
    case 'rating': case 'nps':
      return Number.isInteger(value) && Number(value) >= (field.type === 'nps' ? 0 : 1)
        && Number(value) <= (field.type === 'nps' ? 10 : field.meta?.maxRating ?? 5) ? '' : invalid('评分超出范围');
    case 'payment':
      return isRecord(value) && typeof value.intentId === 'string' ? '' : invalid('请完成支付步骤');
    default: return '';
  }
}

function normalizedInputs(schema: FormSchema, answers: Answers) {
  const values = { ...answers };
  for (const page of schema.pages) {
    for (const field of page.fields) {
      const value = values[field.id];
      if (field.type === 'number' && typeof value === 'string' && value.trim()) {
        const number = Number(value.replace(',', '.'));
        if (Number.isFinite(number)) values[field.id] = number;
      }
    }
  }
  return values;
}

function splitCards(fields: FormField[]) {
  const groups: FormField[][] = [];
  let pending: FormField[] = [];
  for (const field of fields) {
    pending.push(field);
    if (!structure.has(field.type)) {
      groups.push(pending);
      pending = [];
    }
  }
  if (pending.length) {
    if (groups.length) groups[groups.length - 1].push(...pending);
    else groups.push(pending);
  }
  return groups;
}

export default function PublicFormRoute() {
  const params = useLocalSearchParams<{ id: string; preview?: string; artifact?: string }>();
  return <PublicForm key={`${params.id}:${params.preview ?? ''}:${params.artifact ?? ''}`} id={params.id} preview={params.preview === '1'} artifact={params.artifact} />;
}

function PublicForm({ id, preview, artifact }: { id: string; preview: boolean; artifact?: string }) {
  const params = useLocalSearchParams();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [payload, setPayload] = useState<PublicFormPayload>();
  const [loadError, setLoadError] = useState('');
  const [locked, setLocked] = useState(false);
  const [password, setPassword] = useState('');
  const [credential, setCredential] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Answers>({});
  const [position, setPosition] = useState<Position>(first);
  const [trail, setTrail] = useState<Position[]>([]);
  const [privacy, setPrivacy] = useState(false);
  const [draftKey, setDraftKey] = useState<string>();
  const [restored, setRestored] = useState(false);
  const [receipt, setReceipt] = useState<SubmissionRecord | 'preview'>();
  const [feedback, setFeedback] = useState(0);
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<string>();
  const [picker, setPicker] = useState<FormField>();
  const [other, setOther] = useState<Record<string, string>>({});
  const scroll = useRef<ScrollView>(null);
  const start = useRef(0);
  const sessionId = useRef(studioId('session'));
  const seenSteps = useRef(new Set<string>());
  const draftWrites = useRef(Promise.resolve());
  const advancing = useRef(false);
  const viewed = useRef(false);

  const search = useMemo(() => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (key === 'id' || key === 'preview' || key === 'artifact') continue;
      for (const text of typeof value === 'string' ? [value] : value ?? []) query.append(key, text);
    }
    return query.toString();
  }, [params]);
  const initialSearch = useRef(search);
  const query = new URLSearchParams(initialSearch.current);
  const deviceType = Platform.OS === 'web' && width >= 900 ? 'desktop' : width >= 768 ? 'tablet' : 'mobile';
  const attribution = {
    utmSource: query.get('utm_source') ?? (Platform.OS === 'web' && typeof navigator !== 'undefined' && /MicroMessenger/i.test(navigator.userAgent) ? 'wechat' : undefined),
    utmMedium: query.get('utm_medium') ?? undefined, utmCampaign: query.get('utm_campaign') ?? undefined,
    referrer: Platform.OS === 'web' ? document.referrer || undefined : undefined, deviceType,
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError('');
      try {
        await hydrateDevMode();
        const editor = useEditorStore.getState().schema;
        const candidate = artifact === '1' ? useAiStore.getState().threads[id]?.artifact?.result.schema : undefined;
        const local = candidate ?? (editor?.id === id ? editor : null);
        const result = preview && local
          ? { schema: local, isFull: false, notYetOpen: false, remainingSlots: null, requiresPassword: false, optionCounts: {} }
          : await api.getPublicForm(id, credential);
        if (!active) return;
        if (result.requiresPassword) {
          setLocked(true);
          if (attempt) setLoadError('访问密码错误');
          return;
        }
        const { schema } = result;
        const key = scopedKey('public-draft', resolveApiBase(), 'respondent', schema.id);
        const stored = preview || schema.security?.e2eeEnabled || credential ? null : await readLocal<Draft>(key);
        if (!active) return;
        const saved = stored?.version === schema.version ? stored : null;
        setAnswers({ ...extractUrlPrefills(schema, initialSearch.current), ...saved?.answers });
        setPosition(saved && schema.pages[saved.position.page] ? saved.position : first);
        setTrail(saved?.trail.filter((step) => Boolean(schema.pages[step.page])) ?? []);
        setPrivacy(saved?.privacy ?? false);
        setRestored(Boolean(saved && (Object.keys(saved.answers).length || saved.trail.length || saved.privacy)));
        setDraftKey(preview || schema.security?.e2eeEnabled || credential ? undefined : key);
        setPayload(result);
        setLocked(false);
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && (error.status === 401 || error.code === 'PASSWORD_REQUIRED')) {
          setLocked(true);
          setLoadError(attempt ? '访问密码错误' : '');
        } else setLoadError(error instanceof Error ? brandAiCopy(error.message) : '无法打开表单');
      } finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [artifact, attempt, credential, id, preview]);

  const schema = payload?.schema;
  const closed = Boolean(!preview && payload && (payload.isFull || payload.notYetOpen || schema?.settings?.acceptingResponses === false
    || (schema?.settings?.closeAt && Date.parse(schema.settings.closeAt) <= Date.now())));
  const inputs = useMemo(() => schema ? normalizedInputs(schema, answers) : answers, [schema, answers]);
  const logic = useMemo(() => schema ? evaluateLogic(schema, inputs) : null, [schema, inputs]);
  const values = useMemo(() => ({ ...inputs, ...logic?.computedValues }), [inputs, logic]);
  const isCard = schema?.displayMode === 'card';
  const page = schema?.pages[position.page];
  const visible = (page?.fields ?? []).filter((field) => field.type !== 'hidden' && !logic?.hiddenFieldIds.has(field.id));
  const cardGroups = isCard ? splitCards(visible) : [];
  const cardIndex = Math.min(position.card, Math.max(0, cardGroups.length - 1));
  const shown = isCard ? cardGroups[cardIndex] ?? [] : visible;
  const cardField = isCard ? shown.find((field) => !structure.has(field.type)) : undefined;
  const nextPage = schema && logic ? getNextPageIndex(schema, position.page, logic) : '__SUBMIT__';
  const next: Position | undefined = isCard && cardIndex + 1 < cardGroups.length ? { page: position.page, card: cardIndex + 1 }
    : nextPage === '__SUBMIT__' ? undefined : { page: nextPage, card: 0 };
  const pipe = (text: string) => schema ? brandAiCopy(resolvePipedText(text, schema, values)) : text;

  const track = (eventType: string, extra?: Answers) => {
    if (!preview && schema && !closed && !locked) {
      void api.trackAnalytics([{ formId: schema.id, sessionId: sessionId.current, eventType, ...attribution, ...extra }]).catch(() => {});
    }
  };
  useEffect(() => {
    if (!schema || locked || closed || preview || receipt) return;
    if (!viewed.current) { viewed.current = true; track('view'); }
    if (page && !seenSteps.current.has(page.id)) {
      seenSteps.current.add(page.id);
      track('step_view', { pageId: page.id });
    }
    if (page && cardField && !seenSteps.current.has('card:' + cardField.id)) {
      seenSteps.current.add('card:' + cardField.id);
      track('card_view', { pageId: page.id, fieldId: cardField.id });
    }
  }, [schema, locked, closed, preview, receipt, page?.id, cardField?.id]);

  useEffect(() => {
    if (!draftKey || !schema || locked || closed || receipt || (!Object.keys(answers).length && !privacy && !trail.length)) return;
    const key = draftKey;
    const snapshot = { version: schema.version, answers, position, trail, privacy };
    const persist = () => {
      draftWrites.current = draftWrites.current.then(() => writeLocal(key, snapshot)).catch((error) => {
        report(error);
      });
    };
    persist();
  }, [draftKey, schema, locked, closed, receipt, answers, position, trail, privacy]);

  const clear = async () => {
    if (!schema) return;
    setAnswers(extractUrlPrefills(schema, initialSearch.current));
    setRestored(false);
    setPosition(first);
    setTrail([]);
    setErrors({});
    setOther({});
    setPrivacy(false);
    setSubmitError('');
    if (draftKey) {
      draftWrites.current = draftWrites.current.then(() => removeLocal(draftKey)).catch(report);
      await draftWrites.current;
    }
  };

  const begin = () => {
    if (start.current) return;
    start.current = Date.now();
    track('start');
  };
  const write = (field: FormField, value: unknown) => {
    begin();
    setAnswers((current) => ({ ...current, [field.id]: value }));
    setErrors((current) => ({ ...current, [field.id]: '' }));
    setSubmitError('');
  };
  const goTo = (target: Position) => {
    setPosition(target);
    setSubmitError('');
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const back = () => {
    const previous = trail.at(-1);
    if (!previous) return;
    setTrail((current) => current.slice(0, -1));
    goTo(previous);
  };
  const required = (field: FormField) => Boolean(field.required || logic?.requiredFieldIds.has(field.id) || (field.type === 'consent' && schema?.security?.gdprConsentRequired));
  const validateFields = (fields: FormField[]) => Object.fromEntries(fields
    .filter((field) => !structure.has(field.type) && field.type !== 'hidden' && !logic?.hiddenFieldIds.has(field.id))
    .map((field) => {
      const value = values[field.id];
      const amount = field.meta?.amountFieldId ? values[field.meta.amountFieldId] : field.meta?.price;
      const paymentChanged = field.type === 'payment' && isRecord(value) && value.amount !== Math.max(0, Number(amount ?? 0)).toFixed(2);
      return [field.id, paymentChanged ? '请重新确认金额' : validate(field, value, required(field))];
    })
    .filter(([, error]) => Boolean(error)));

  const advance = async () => {
    if (!schema || !logic || advancing.current || uploading || receipt || closed || locked) return;
    begin();
    if (page && nextPage === position.page && (!isCard || cardIndex + 1 >= cardGroups.length)) {
      setSubmitError('检测到跳页循环');
      return;
    }
    const problems = validateFields(shown);
    if (Object.keys(problems).length) {
      setErrors(problems);
      for (const fieldId of Object.keys(problems)) track('validation_error', { pageId: page?.id, fieldId });
      return;
    }
    const loop = next && (next.page !== position.page || next.card <= position.card)
      && [...trail, position].some((step) => step.page === next.page && step.card === next.card);
    if (loop) { setSubmitError('检测到跳页循环'); return; }
    if (next) {
      setTrail((current) => [...current, { page: position.page, card: cardIndex }]);
      goTo(next);
      return;
    }

    const path = new Set<number>();
    let pageIndex: number | '__SUBMIT__' = 0;
    while (pageIndex !== '__SUBMIT__' && schema.pages[pageIndex] && !path.has(pageIndex)) {
      path.add(pageIndex);
      pageIndex = getNextPageIndex(schema, pageIndex, logic);
    }
    const reachableFields = [...path].flatMap((index) => schema.pages[index].fields);
    const finalErrors = validateFields(reachableFields);
    if (Object.keys(finalErrors).length) {
      const badField = Object.keys(finalErrors)[0];
      const index = schema.pages.findIndex((item) => item.fields.some((field) => field.id === badField));
      const card = isCard ? splitCards(schema.pages[index].fields.filter((field) => field.type !== 'hidden' && !logic.hiddenFieldIds.has(field.id))).findIndex((group) => group.some((field) => field.id === badField)) : 0;
      const badPosition = { page: index, card: Math.max(0, card) };
      const earlier = trail.findIndex((step) => step.page === badPosition.page && step.card === badPosition.card);
      if (earlier >= 0) setTrail(trail.slice(0, earlier));
      goTo(badPosition);
      setErrors(finalErrors);
      return;
    }
    const hasConsentField = reachableFields.some((field) => field.type === 'consent' && !logic.hiddenFieldIds.has(field.id));
    if (schema.security?.gdprConsentRequired && !hasConsentField && !privacy) {
      setSubmitError(schema.security.e2eeEnabled ? '请确认同意隐私政策' : '该表单缺少隐私同意题');
      return;
    }
    if (preview) { setReceipt('preview'); scroll.current?.scrollTo({ y: 0, animated: false }); return; }
    advancing.current = true;
    setBusy(true);
    try {
      const encrypted = Boolean(schema.security?.e2eeEnabled);
      const publicKey = schema.security?.publicKeyJwk;
      if (encrypted && (!globalThis.crypto?.subtle || !publicKey)) throw new Error('请在浏览器版提交此加密表单');
      const submitted = Object.fromEntries(reachableFields.filter((field) => !structure.has(field.type)
        && (field.type === 'hidden' || !logic.hiddenFieldIds.has(field.id)) && values[field.id] !== undefined && values[field.id] !== '')
        .map((field) => [field.id, values[field.id]]));
      const consentField = reachableFields.find((field) => field.type === 'consent' && !logic.hiddenFieldIds.has(field.id));
      const consent = consentField ? submitted[consentField.id] : null;
      const durationMs = Date.now() - start.current;
      const data = encrypted && publicKey ? await encryptSubmissionPayload(submitted, publicKey) : submitted;
      const email = reachableFields.find((field) => field.type === 'email' && typeof submitted[field.id] === 'string');
      const response = await api.submitForm(schema.id, {
        data, isEncrypted: encrypted, deviceId: await deviceId(), durationMs, ...attribution,
        ...(email && (!encrypted || schema.settings?.limitOnePerUser === 'email') ? { respondentEmail: submitted[email.id] } : {}),
        consentTimestamp: isRecord(consent) && consent.accepted ? consent.timestamp : privacy ? new Date().toISOString() : undefined,
        policyVersion: consentField?.meta?.policyVersion ?? (schema.security as { privacyPolicyVersion?: string }).privacyPolicyVersion,
      }, credential);
      setReceipt(response);
      scroll.current?.scrollTo({ y: 0, animated: false });
      track('submit', { durationMs });
      if (draftKey) {
        draftWrites.current = draftWrites.current.then(() => removeLocal(draftKey)).catch(report);
        await draftWrites.current;
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === 'PASSWORD_REQUIRED') {
        setLocked(true);
        setLoadError('访问密码错误');
      } else setSubmitError(error instanceof Error ? brandAiCopy(error.message) : '提交失败');
    } finally { advancing.current = false; setBusy(false); }
  };

  const upload = async (field: FormField, photos: boolean) => {
    if (!schema || uploading) return;
    setUploading(field.id);
    try {
      const types = field.meta?.acceptedTypes?.split(',').map((type) => type.trim()).filter(Boolean);
      const mimeTypes = types?.filter((type) => !type.startsWith('.')) ?? [];
      const result = photos
        ? await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: field.meta?.multiple === true })
        : await DocumentPicker.getDocumentAsync({ type: mimeTypes.length && mimeTypes.length === types?.length ? mimeTypes : '*/*', multiple: field.meta?.multiple === true, copyToCacheDirectory: true });
      if (result.canceled) return;
      const assets = result.assets.map((asset) => ({
        uri: asset.uri, name: ('name' in asset ? asset.name : asset.fileName) || '图片.jpg',
        size: ('fileSize' in asset ? asset.fileSize : 'size' in asset ? asset.size : 0) ?? 0,
        mimeType: asset.mimeType,
      }));
      const size = Math.min(field.meta?.maxFileSizeMB ?? 10, 10);
      for (const asset of assets) {
        if (asset.size > size * 1024 * 1024) throw new Error(`文件大小不能超过 ${size} MB`);
        if (types?.length && !types.some((type) => type === '*/*' || (type.startsWith('.') ? asset.name.toLowerCase().endsWith(type.toLowerCase())
          : type.endsWith('/*') ? asset.mimeType?.startsWith(type.slice(0, -1)) : type === asset.mimeType))) throw new Error('文件格式不符合要求');
      }
      const refs: UploadedFileRef[] = [];
      for (const asset of assets) {
        const local = { name: asset.name, size: asset.size, type: asset.mimeType ?? 'application/octet-stream' };
        if (preview) refs.push(local);
        else if (schema.security?.e2eeEnabled) {
          if (!globalThis.crypto?.subtle) throw new Error('请在浏览器版上传加密附件');
          const response = await fetch(asset.uri);
          if (!response.ok) throw new Error('无法读取文件');
          const bytes = new Uint8Array(await response.arrayBuffer());
          if (bytes.length > 1_048_576) throw new Error('加密附件大小不能超过 1 MB');
          refs.push({ ...local, size: bytes.length, dataUrl: `data:${local.type};base64,${base64(bytes)}` });
        } else refs.push(await api.uploadFile(schema.id, asset));
      }
      const previous = values[field.id];
      write(field, field.meta?.multiple ? [...(Array.isArray(previous) ? previous : previous ? [previous] : []), ...refs] : refs[0]);
    } catch (error) { report(error); } finally { setUploading(undefined); }
  };

  const textColor = schema?.theme?.textColor || colors.ink;
  const accent = schema?.theme?.accentColor || colors.sapphire;
  const surface = schema?.theme?.surfaceColor || colors.surface;
  const background = schema?.theme?.backgroundColor || colors.stage;
  const defaultBackground = [colors.stage, '#F8FAFC'].includes(background.toUpperCase());
  const fontScale = (schema?.theme as { fontScale?: string } | undefined)?.fontScale;
  const sizeOffset = fontScale === 'comfortable' ? 2 : fontScale === 'compact' ? -1 : 0;
  const body = [ui.body, { color: textColor, fontSize: 15 + sizeOffset }];
  const question = [ui.title, { color: textColor, fontSize: 19 + sizeOffset }];
  const fieldBorderRadius = { none: 0, sm: 8, md: 12, lg: 18, full: 24 }[schema?.theme?.borderRadius ?? 'md'];
  const inputStyle = { backgroundColor: surface, color: textColor, borderRadius: fieldBorderRadius };

  const fieldControl = (field: FormField) => {
    const value = values[field.id];
    if (field.meta?.calcFormula) return <Text style={[ui.input, inputStyle, { color: accent, fontVariant: ['tabular-nums'] }]}>{formatFieldValueForPiping(value) || '—'}</Text>;
    switch (field.type) {
      case 'short_text': case 'long_text': case 'email': case 'phone': case 'url': case 'number': case 'date': case 'time': {
        const keyboard = { email: 'email-address', phone: 'phone-pad', url: 'url', number: 'decimal-pad', date: 'numbers-and-punctuation', time: 'numbers-and-punctuation' } as const;
        const displayValue = logic?.computedValues[field.id] ?? answers[field.id];
        return <Input style={inputStyle} accessibilityLabel={pipe(field.label)} value={typeof displayValue === 'string' || typeof displayValue === 'number' ? String(displayValue) : ''}
          placeholder={pipe(field.placeholder ?? (field.type === 'date' ? 'YYYY-MM-DD' : field.type === 'time' ? 'HH:mm' : ''))}
          multiline={field.type === 'long_text'} autoCapitalize={['email', 'url'].includes(field.type) ? 'none' : 'sentences'} maxLength={field.validation?.maxLength}
          keyboardType={keyboard[field.type as keyof typeof keyboard] ?? 'default'} onChangeText={(text) => write(field, text)} />;
      }
      case 'select': {
        const selected = typeof value === 'string' && value.length > 0;
        const label = pipe(selected ? value : field.placeholder || '选择选项');
        const labelColor = selected ? textColor : colors.muted;
        return <PressScale style={[ui.input, ui.dropdown, inputStyle]} accessibilityLabel={`${pipe(field.label)} · ${label}`}
          accessibilityState={{ expanded: picker?.id === field.id }} onPress={() => setPicker(field)}>
          <Text numberOfLines={1} style={[body, { flexShrink: 1, color: labelColor, includeFontPadding: false }]}>{label}</Text>
          <ChevronDown size={17} color={labelColor} />
        </PressScale>;
      }
      case 'radio': case 'checkbox': {
        const options = field.options ?? [];
        const checkbox = field.type === 'checkbox';
        const selected = checkbox ? (Array.isArray(value) ? value : []) : typeof value === 'string' ? [value] : [];
        const customValue = selected.find((item) => typeof item === 'string' && !options.includes(item));
        const otherActive = Object.hasOwn(other, field.id) || typeof customValue === 'string';
        const changeOther = (text: string) => {
          setOther((old) => ({ ...old, [field.id]: text }));
          write(field, checkbox ? [...selected.filter((item) => options.includes(item)), ...(text.trim() ? [text] : [])] : text);
        };
        return <View style={{ gap: 8 }}>
          {options.map((option) => {
            const chosen = selected.includes(option);
            return <PillButton key={option} label={`${checkbox ? chosen ? '☑' : '□' : chosen ? '◉' : '○'}  ${pipe(option)}`} selected={chosen} tone={chosen ? 'accent' : 'neutral'}
              disabled={!chosen && optionFull(payload, field, option)} onPress={() => {
                if (checkbox) write(field, chosen ? selected.filter((item) => item !== option) : [...selected, option]);
                else {
                  setOther((current) => { const copy = { ...current }; delete copy[field.id]; return copy; });
                  write(field, option);
                }
              }} />;
          })}
          {field.meta?.allowOther && <>
            <PillButton label="其他" selected={otherActive} tone={otherActive ? 'accent' : 'neutral'} onPress={() => {
              if (otherActive) {
                setOther((current) => { const copy = { ...current }; delete copy[field.id]; return copy; });
                write(field, checkbox ? selected.filter((item) => options.includes(item)) : '');
              } else changeOther('');
            }} />
            {otherActive && <Input style={inputStyle} accessibilityLabel="其他选项" placeholder="其他" value={other[field.id] ?? customValue ?? ''} onChangeText={changeOther} />}
          </>}
        </View>;
      }
      case 'rating': case 'nps':
        return <View style={ui.wrap}>{Array.from({ length: field.type === 'nps' ? 11 : field.meta?.maxRating ?? 5 }, (_, i) => {
          const score = field.type === 'nps' ? i : i + 1;
          return <PillButton key={score} label={field.type === 'nps' ? String(score) : score <= Number(value) ? '★' : '☆'}
            accessibilityLabel={field.type === 'nps' ? `${score} 分` : `${score} 星`} selected={score === Number(value)} tone={score === Number(value) ? 'accent' : 'neutral'} onPress={() => write(field, score)} />;
        })}</View>;
      case 'file': {
        const files = (Array.isArray(value) ? value : value ? [value] : []) as UploadedFileRef[];
        const types = field.meta?.acceptedTypes ?? '';
        return <View style={{ gap: 8 }}>
          {files.map((file, i) => <View key={file.id ?? i} style={ui.row}><Text style={[body, ui.fill]} numberOfLines={1}>{file.name}</Text>
            <PillButton label="移除" onPress={() => write(field, field.meta?.multiple ? files.filter((_, index) => index !== i) : undefined)} /></View>)}
          <View style={ui.wrap}>
            <PillButton label={uploading === field.id ? '上传中…' : '选择文件'} disabled={Boolean(uploading)} onPress={() => void upload(field, false)} />
            {(!types || /image\//i.test(types)) && <PillButton label="选择照片" disabled={Boolean(uploading)} onPress={() => void upload(field, true)} />}
          </View>
        </View>;
      }
      case 'signature':
        return <SignaturePad value={typeof value === 'string' ? value : null} onChange={(signature) => write(field, signature)} />;
      case 'consent': {
        const accepted = isRecord(value) && value.accepted === true;
        const label = pipe(field.meta?.consentText || '同意隐私政策');
        return <PillButton label={`${accepted ? '☑' : '□'}  ${label}`} selected={accepted} tone={accepted ? 'accent' : 'neutral'}
          onPress={() => write(field, { accepted: !accepted, timestamp: !accepted ? new Date().toISOString() : undefined, policyVersion: field.meta?.policyVersion })} />;
      }
      case 'payment': {
        const amount = Number((field.meta?.amountFieldId ? values[field.meta.amountFieldId] : field.meta?.price) ?? 0);
        const display = Number.isFinite(amount) ? Math.max(0, amount).toFixed(2) : '—';
        const currency = field.meta?.currency ?? schema?.integrations?.stripe?.currency ?? 'CNY';
        const canTest = field.meta?.demoMode || (schema?.integrations?.stripe?.enabled && schema.integrations.stripe.mode === 'test');
        const paid = isRecord(value) && value.amount === display && typeof value.intentId === 'string';
        return <View style={{ padding: 14, borderRadius: 12, gap: 8, borderWidth: 1, borderColor: colors.iceBorder }}>
          {!!field.meta?.productName && <Text style={body}>{pipe(field.meta.productName)}</Text>}
          <Text style={[question, { fontVariant: ['tabular-nums'] }]}>{currency} {display}</Text>
          {canTest || preview
            ? <PillButton label={paid ? '已确认' : '确认金额'} tone="accent" disabled={paid || display === '—'} onPress={() => write(field, { intentId: studioId('pi_demo'), amount: display, currency })} />
            : <PillButton label="打开付款页面" onPress={() => void Linking.openURL(apiAssetUrl('/f/' + encodeURIComponent(id))).catch(report)} />}
        </View>;
      }
      default: return null;
    }
  };

  const sendFeedback = async (rating: number) => {
    if (!schema || preview || feedbackBusy || feedback) return;
    setFeedbackBusy(true);
    try { await api.sendFeedback({ formId: schema.id, rating, context: { source: 'receipt' } }); setFeedback(rating); }
    catch (error) { report(error); } finally { setFeedbackBusy(false); }
  };
  const resubmit = async () => {
    await clear();
    setReceipt(undefined);
    setFeedback(0);
    if (!preview) {
      start.current = 0;
      viewed.current = false;
      seenSteps.current.clear();
      sessionId.current = studioId('session');
      setAttempt((value) => value + 1);
    }
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  useEffect(() => {
    const redirect = schema?.settings?.redirectUrl;
    if (preview || !receipt || !redirect || !/^https?:\/\//i.test(redirect)) return;
    const timer = setTimeout(() => { void Linking.openURL(redirect).catch(report); }, 1800);
    return () => clearTimeout(timer);
  }, [preview, receipt, schema?.settings?.redirectUrl]);

  const cover = coverSource(schema?.cover);
  const progress = schema?.pages.length ? (isCard && cardGroups.length
    ? (position.page + (cardIndex + 1) / cardGroups.length) / schema.pages.length
    : (position.page + 1) / schema.pages.length) : 1;
  const redirect = !preview && schema?.settings?.redirectUrl && /^https?:\/\//i.test(schema.settings.redirectUrl) ? schema.settings.redirectUrl : undefined;
  const wholeFormConsent = Boolean(schema?.security?.gdprConsentRequired && schema.security.e2eeEnabled && !schema.pages.flatMap((item) => item.fields)
    .some((field) => field.type === 'consent' && !logic?.hiddenFieldIds.has(field.id)));
  const panel = (children: ReactNode) => <CeramicCard style={[ui.card, { backgroundColor: surface }]}>{children}</CeramicCard>;

  return <StageBackground style={ui.fill}>
    <SafeAreaView style={[ui.fill, { backgroundColor: defaultBackground ? 'transparent' : background }]}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ width: '100%', maxWidth: isCard ? 520 : 680, alignSelf: 'center', padding: 16, paddingTop: isCard ? 28 : 16, paddingBottom: 48, gap: 14 }}>
        {preview && <View style={ui.row}>
          <PillButton label="返回编辑" icon={<ChevronLeft size={17} color={colors.ink} />} onPress={() => router.canGoBack()
            ? router.back() : router.replace({ pathname: '/studio/[id]', params: { id } })} />
          <View style={{ minHeight: 32, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: colors.sapphireWash,
            borderRadius: 999, borderCurve: 'continuous', borderWidth: hairlineWidth, borderColor: colors.iceBorder }}>
            <Text style={[ui.muted, { includeFontPadding: false }]}>预览模式</Text>
          </View>
        </View>}
        {loading ? <ActivityIndicator color={accent} /> : locked ? panel(<>
          <Text style={question}>访问密码</Text>
          <Input accessibilityLabel="访问密码" secureTextEntry value={password} onChangeText={setPassword} onSubmitEditing={() => { setCredential(password); setAttempt((value) => value + 1); }} />
          {!!loadError && <Text style={{ color: colors.danger }}>{loadError}</Text>}
          <PillButton label="继续" tone="primary" disabled={!password} onPress={() => { setCredential(password); setAttempt((value) => value + 1); }} />
        </>) : closed ? panel(<Text style={question}>{pipe(schema?.settings?.closedMessage || (payload?.isFull ? '收集份数已满' : payload?.notYetOpen ? '表单尚未开放' : '该表单已暂停收集'))}</Text>)
          : !schema ? panel(<><Text style={question}>{loadError || '表单不可用'}</Text><PillButton label="重新加载" onPress={() => setAttempt((value) => value + 1)} /></>)
          : receipt ? panel(<>
            <Image source={brandImages.successCelebration} style={{ width: '100%', height: 170 }} contentFit="contain" />
            <Text style={[question, { textAlign: 'center' }]}>{pipe(schema.thankYouTitle || '提交成功')}</Text>
            {!!schema.thankYouMessage && <Text style={[body, { textAlign: 'center' }]}>{pipe(schema.thankYouMessage)}</Text>}
            {receipt !== 'preview' && receipt.receiptCode && <PillButton label={`${receipt.receiptCode} · 复制`} tone="accent" onPress={() => {
              void Clipboard.setStringAsync(receipt.receiptCode!).then(() => useToastStore.getState().show('已复制', 'success')).catch(report);
            }} />}
            {schema.settings?.allowResubmit !== false && <PillButton label="再填一份" onPress={() => void resubmit()} />}
            {redirect && <PillButton label="继续" tone="primary" onPress={() => void Linking.openURL(redirect).catch(report)} />}
            {!preview && <View style={[ui.wrap, { justifyContent: 'center' }]}>{[1, 2, 3, 4, 5].map((rating) =>
              <PillButton key={rating} accessibilityLabel={`反馈 ${rating} 星`} label={rating <= feedback ? '★' : '☆'} disabled={feedbackBusy || Boolean(feedback)} onPress={() => void sendFeedback(rating)} />)}</View>}
          </>) : <>
            {panel(<>
              {cover ? <Image source={cover} style={{ height: 120, borderRadius: 14 }} contentFit="cover" />
                : schema.cover && ['solid', 'gradient'].includes(schema.cover.style) && <View style={{ height: 92, borderRadius: 14, backgroundColor: accent }} />}
              <Text style={[question, { fontSize: 27 + sizeOffset, letterSpacing: -0.8 }]}>{pipe(schema.title)}</Text>
              {!!schema.description && <Text style={body}>{pipe(schema.description)}</Text>}
              {schema.settings?.showProgressBar !== false && schema.pages.length > 0 && <>
                <Text style={body}>{position.page + 1} / {schema.pages.length}{isCard && cardGroups.length ? ` · ${cardIndex + 1} / ${cardGroups.length}` : ''}</Text>
                <View accessibilityRole="progressbar" accessibilityValue={{ now: Math.round(progress * 100), min: 0, max: 100 }}
                  style={{ height: 6, backgroundColor: colors.sapphireWash, borderRadius: 4 }}>
                  <View style={{ width: `${progress * 100}%`, height: 6, borderRadius: 4, backgroundColor: accent }} />
                </View>
              </>}
              {restored && <View style={ui.row}><Text style={body}>已恢复草稿</Text><PillButton label="清空" onPress={() => void clear()} /></View>}
            </>)}
            {page && (schema.pages.length > 1 || page.description) && <View style={{ gap: 5 }}>
              <Text style={[question, { color: background === surface ? textColor : background === colors.obsidianPressed ? colors.surface : colors.ink }]}>{pipe(page.title)}</Text>
              {!!page.description && <Text style={[body, { color: background === colors.obsidianPressed ? colors.surface : colors.ink }]}>{pipe(page.description)}</Text>}
            </View>}
            {shown.map((field) => field.type === 'divider'
              ? <View key={field.id} style={{ height: 1, backgroundColor: colors.iceBorder }} />
              : <CeramicCard key={field.id} style={[ui.card, { backgroundColor: surface }, errors[field.id] && { borderColor: colors.danger }]}>
                <Text style={field.type === 'paragraph' ? body : question}>{pipe(field.label)}
                  {!structure.has(field.type) && required(field) && <Text style={{ color: colors.danger }}> *</Text>}</Text>
                {!!field.meta?.description && <Text style={body}>{pipe(field.meta.description)}</Text>}
                {fieldControl(field)}
                {!!errors[field.id] && <Text style={{ color: colors.danger }}>{pipe(errors[field.id])}</Text>}
              </CeramicCard>)}
            {wholeFormConsent && !next && panel(<Toggle label="同意隐私政策" value={privacy} onChange={setPrivacy} />)}
            {!!submitError && panel(<Text style={{ color: colors.danger }}>{submitError}</Text>)}
            {!preview && schema.security?.e2eeEnabled && !globalThis.crypto?.subtle && <PillButton label="在浏览器中安全填写" tone="accent"
              onPress={() => void Linking.openURL(apiAssetUrl('/f/' + encodeURIComponent(id))).catch(report)} />}
            <View style={ui.row}>
              {!!trail.length && <PillButton label="上一步" disabled={busy} onPress={back} />}
              <PillButton style={ui.fill} label={busy ? '提交中…' : next ? '下一步' : pipe(schema.submitLabel || '提交')} tone="primary"
                disabled={busy || Boolean(uploading)} onPress={() => void advance()} />
            </View>
          </>}
      </ScrollView>
      <AppModalSheet visible={Boolean(picker)} title={picker && pipe(picker.label)} onClose={() => setPicker(undefined)}>
        {picker && <View style={{ gap: 8 }}>{(picker.options ?? []).map((option) =>
          <PillButton key={option} label={pipe(option)} selected={values[picker.id] === option}
            disabled={values[picker.id] !== option && optionFull(payload, picker, option)} tone={values[picker.id] === option ? 'accent' : 'neutral'}
            onPress={() => { write(picker, option); setPicker(undefined); }} />)}</View>}
      </AppModalSheet>
    </SafeAreaView>
  </StageBackground>;
}

function optionFull(payload: PublicFormPayload | undefined, field: FormField, option: string) {
  const quota = field.meta?.optionQuotas?.[option];
  return typeof quota === 'number' && quota > 0 && (payload?.optionCounts[field.id]?.[option] ?? 0) >= quota;
}
