import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  isRecord, normalizedInputs, PublicFieldControl, PublicSelectSheet, splitCards, STRUCTURE_TYPES, validateField,
  type Answers,
} from '@/components/PublicFieldControl';
import { PublicBlockedCard, PublicReceiptCard } from '@/components/PublicReceiptCard';
import { coverSource, makeId, report, Toggle, ui } from '@/components/StudioPrimitives';
import { CeramicCard, PillButton, StageBackground } from '@/components/UiPrimitives';
import { api, ApiError, apiAssetUrl, brandAiCopy } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { readLocal, removeLocal, scopedKey, writeLocal } from '@/lib/storage';
import { encryptSubmissionPayload } from '@/shared/crypto';
import { evaluateLogic, getNextPageIndex } from '@/shared/logicEngine';
import { extractUrlPrefills, resolvePipedText } from '@/shared/piping';
import type { FormField, PublicFormPayload, SubmissionRecord } from '@/shared/schema';
import { useAiStore } from '@/stores/aiStore';
import { hydrateDevMode, resolveApiBase } from '@/stores/devModeStore';
import { useEditorStore } from '@/stores/editorStore';
import { colors, motion } from '@/theme/tokens';

type Position = { page: number; card: number };
type Draft = { version: number; answers: Answers; trail: Position[]; position: Position; privacy: boolean };
const FIRST: Position = { page: 0, card: 0 };
const DEVICE_KEY = 'tp-mobile-respondent-device';
const RADIUS_MAP = { none: 0, sm: 8, md: 12, lg: 18, full: 24 } as const;
let deviceTask: Promise<string> | undefined;

function deviceId() {
  return deviceTask ??= readLocal<string>(DEVICE_KEY).then(async (existing) => {
    if (existing) return existing;
    const id = makeId('device');
    await writeLocal(DEVICE_KEY, id).catch(() => {});
    return id;
  });
}

function SpringProgressBar({ progress, accent, isDark }: { progress: number; accent: string; isDark: boolean }) {
  const reduced = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const clamped = Math.max(0, Math.min(1, progress));
  const value = useSharedValue(clamped);

  useEffect(() => {
    value.set(reduced ? clamped : withSpring(clamped, motion.progress));
  }, [clamped, reduced, value]);

  const fillStyle = useAnimatedStyle(() => {
    const scale = value.get();
    return {
      opacity: trackWidth > 0 ? 1 : 0,
      transform: [
        { translateX: -(1 - scale) * (trackWidth / 2) },
        { scaleX: scale },
      ],
    };
  }, [trackWidth]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ now: Math.round(clamped * 100), min: 0, max: 100 }}
      onLayout={({ nativeEvent }) => setTrackWidth(nativeEvent.layout.width)}
      style={[styles.progressTrack, isDark && styles.progressTrackDark]}
    >
      <Animated.View style={[styles.progressFill, { backgroundColor: accent }, fillStyle]} />
    </View>
  );
}

function StepTransition({ direction, animate, children }: { direction: 1 | -1; animate: boolean; children: ReactNode }) {
  const reduced = useReducedMotion();
  const shouldAnimate = animate && !reduced;
  const translateX = useSharedValue(shouldAnimate ? direction * 14 : 0);
  const opacity = useSharedValue(shouldAnimate ? 0 : 1);

  useEffect(() => {
    if (!shouldAnimate) return;
    translateX.set(withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) }));
    opacity.set(withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }));
  }, [opacity, shouldAnimate, translateX]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateX: translateX.get() }],
  }));

  return <Animated.View style={[styles.stepGroup, style]}>{children}</Animated.View>;
}

function ShakeWrapper({ hasError, shakeTick, children }: { hasError: boolean; shakeTick: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const offset = useSharedValue(0);

  useEffect(() => {
    if (!hasError || !shakeTick || reduced) return;
    offset.set(withSequence(
      withTiming(-5, { duration: 40 }),
      withTiming(5, { duration: 48 }),
      withTiming(-3, { duration: 48 }),
      withTiming(3, { duration: 48 }),
      withTiming(0, { duration: 56 }),
    ));
  }, [hasError, offset, reduced, shakeTick]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.get() }],
  }));

  return <Animated.View style={style}>{children}</Animated.View>;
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
  const [position, setPosition] = useState<Position>(FIRST);
  const [trail, setTrail] = useState<Position[]>([]);
  const [privacy, setPrivacy] = useState(false);
  const [draftKey, setDraftKey] = useState<string>();
  const [restored, setRestored] = useState(false);
  const [receipt, setReceipt] = useState<SubmissionRecord | 'preview'>();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<string>();
  const [picker, setPicker] = useState<FormField>();
  const [other, setOther] = useState<Record<string, string>>({});
  const [shakeTick, setShakeTick] = useState(0);
  const [stepDirection, setStepDirection] = useState<1 | -1>(1);
  const [hasStepped, setHasStepped] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const start = useRef(0);
  const sessionId = useRef(makeId('session'));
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
    utmMedium: query.get('utm_medium') ?? undefined,
    utmCampaign: query.get('utm_campaign') ?? undefined,
    referrer: Platform.OS === 'web' ? document.referrer || undefined : undefined,
    deviceType,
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
        const allowDraft = !preview && !schema.security?.e2eeEnabled && !credential;
        const stored = allowDraft ? await readLocal<Draft>(key) : null;
        if (!active) return;
        const saved = stored?.version === schema.version ? stored : null;
        setAnswers({ ...extractUrlPrefills(schema, initialSearch.current), ...saved?.answers });
        setPosition(saved && schema.pages[saved.position.page] ? saved.position : FIRST);
        setTrail(saved?.trail.filter((step) => Boolean(schema.pages[step.page])) ?? []);
        setPrivacy(saved?.privacy ?? false);
        setRestored(Boolean(saved && (Object.keys(saved.answers).length || saved.trail.length || saved.privacy)));
        setDraftKey(allowDraft ? key : undefined);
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
  const cardField = isCard ? shown.find((field) => !STRUCTURE_TYPES.has(field.type)) : undefined;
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
    if (page && !seenSteps.current.has(page.id)) { seenSteps.current.add(page.id); track('step_view', { pageId: page.id }); }
    if (page && cardField && !seenSteps.current.has('card:' + cardField.id)) {
      seenSteps.current.add('card:' + cardField.id);
      track('card_view', { pageId: page.id, fieldId: cardField.id });
    }
  }, [schema, locked, closed, preview, receipt, page?.id, cardField?.id]);

  useEffect(() => {
    if (!draftKey || !schema || locked || closed || receipt || (!Object.keys(answers).length && !privacy && !trail.length)) return;
    const snapshot = { version: schema.version, answers, position, trail, privacy };
    draftWrites.current = draftWrites.current.then(() => writeLocal(draftKey, snapshot)).catch(report);
  }, [draftKey, schema, locked, closed, receipt, answers, position, trail, privacy]);

  const clear = async () => {
    if (!schema) return;
    setAnswers(extractUrlPrefills(schema, initialSearch.current));
    setRestored(false);
    setPosition(FIRST);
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

  const begin = () => { if (!start.current) { start.current = Date.now(); track('start'); } };
  const write = (field: FormField, value: unknown) => {
    begin();
    setAnswers((current) => ({ ...current, [field.id]: value }));
    setErrors((current) => ({ ...current, [field.id]: '' }));
    setSubmitError('');
  };
  const goTo = (target: Position, direction: 1 | -1 = 1) => {
    setStepDirection(direction);
    setHasStepped(true);
    setPosition(target);
    setSubmitError('');
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const back = () => {
    const previous = trail.at(-1);
    if (!previous) return;
    void haptics.selection();
    setTrail((current) => current.slice(0, -1));
    goTo(previous, -1);
  };
  const required = (field: FormField) => Boolean(field.required || logic?.requiredFieldIds.has(field.id) || (field.type === 'consent' && schema?.security?.gdprConsentRequired));
  const validateFields = (fields: FormField[]) => Object.fromEntries(fields
    .filter((field) => !STRUCTURE_TYPES.has(field.type) && field.type !== 'hidden' && !logic?.hiddenFieldIds.has(field.id))
    .map((field) => {
      const value = values[field.id];
      const amount = field.meta?.amountFieldId ? values[field.meta.amountFieldId] : field.meta?.price;
      const paymentChanged = field.type === 'payment' && isRecord(value) && value.amount !== Math.max(0, Number(amount ?? 0)).toFixed(2);
      return [field.id, paymentChanged ? '请重新确认金额' : validateField(field, value, required(field))];
    })
    .filter(([, error]) => Boolean(error)));

  const advance = async () => {
    if (!schema || !logic || advancing.current || uploading || receipt || closed || locked) return;
    begin();
    if (page && nextPage === position.page && (!isCard || cardIndex + 1 >= cardGroups.length)) { setSubmitError('检测到跳页循环'); return; }
    const problems = validateFields(shown);
    if (Object.keys(problems).length) {
      setErrors(problems);
      setShakeTick((tick) => tick + 1);
      void haptics.error();
      for (const fieldId of Object.keys(problems)) track('validation_error', { pageId: page?.id, fieldId });
      return;
    }
    const loop = next && (next.page !== position.page || next.card <= position.card)
      && [...trail, position].some((step) => step.page === next.page && step.card === next.card);
    if (loop) { setSubmitError('检测到跳页循环'); setShakeTick((tick) => tick + 1); void haptics.error(); return; }
    if (next) { void haptics.selection(); setTrail((current) => [...current, { page: position.page, card: cardIndex }]); goTo(next, 1); return; }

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
      goTo(badPosition, -1);
      setErrors(finalErrors);
      setShakeTick((tick) => tick + 1);
      void haptics.error();
      return;
    }
    const hasConsentField = reachableFields.some((field) => field.type === 'consent' && !logic.hiddenFieldIds.has(field.id));
    if (schema.security?.gdprConsentRequired && !hasConsentField && !privacy) {
      setSubmitError(schema.security.e2eeEnabled ? '请确认同意隐私政策' : '该表单缺少隐私同意题');
      setShakeTick((tick) => tick + 1);
      void haptics.error();
      return;
    }
    if (preview) { setReceipt('preview'); scroll.current?.scrollTo({ y: 0, animated: false }); return; }
    advancing.current = true;
    setBusy(true);
    try {
      const encrypted = Boolean(schema.security?.e2eeEnabled);
      const publicKey = schema.security?.publicKeyJwk;
      if (encrypted && (!globalThis.crypto?.subtle || !publicKey)) throw new Error('请在浏览器版提交此加密表单');
      const submitted = Object.fromEntries(reachableFields.filter((field) => !STRUCTURE_TYPES.has(field.type)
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
        policyVersion: consentField?.meta?.policyVersion ?? schema.security?.privacyPolicyVersion,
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

  const resubmit = async () => {
    await clear();
    setReceipt(undefined);
    if (!preview) {
      start.current = 0;
      viewed.current = false;
      seenSteps.current.clear();
      sessionId.current = makeId('session');
      setAttempt((value) => value + 1);
    }
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const textColor = schema?.theme?.textColor || colors.ink;
  const accent = schema?.theme?.accentColor || colors.sapphire;
  const surface = schema?.theme?.surfaceColor || colors.surface;
  const background = schema?.theme?.backgroundColor || colors.stage;
  const bgUpper = background.toUpperCase();
  const surfaceUpper = surface.toUpperCase();
  const defaultBackground = ([colors.stage, colors.legacyStage, '#F8FAFC'] as readonly string[]).includes(bgUpper);
  const isDarkStage = ([colors.obsidian, colors.obsidianPressed, colors.legacyObsidian, colors.legacyObsidianPressed] as readonly string[]).includes(bgUpper);
  const isDarkSurface = ([colors.obsidian, colors.obsidianPressed, colors.legacyObsidian, colors.legacyObsidianPressed] as readonly string[]).includes(surfaceUpper);
  const sizeOffset = schema?.theme?.fontScale === 'comfortable' ? 2 : schema?.theme?.fontScale === 'compact' ? -1 : 0;
  const bodyStyle = [ui.body, { color: textColor, fontSize: 13 + sizeOffset, lineHeight: 19 + sizeOffset }];
  const questionStyle = [ui.title, { color: textColor, fontSize: 14.5 + sizeOffset, fontWeight: '600' as const }];
  const fieldTheme = { surface, textColor, accent, borderRadius: RADIUS_MAP[schema?.theme?.borderRadius ?? 'md'], bodyStyle, questionStyle };
  const surfaceCard = [ui.card, { backgroundColor: surface }];
  const cover = coverSource(schema?.cover);
  const progress = schema?.pages.length ? (isCard && cardGroups.length
    ? (position.page + (cardIndex + 1) / cardGroups.length) / schema.pages.length
    : (position.page + 1) / schema.pages.length) : 1;
  const wholeFormConsent = Boolean(schema?.security?.gdprConsentRequired && schema.security.e2eeEnabled && !schema.pages.flatMap((item) => item.fields)
    .some((field) => field.type === 'consent' && !logic?.hiddenFieldIds.has(field.id)));
  const unlock = () => { setCredential(password); setAttempt((value) => value + 1); };
  const pageTitleColor = background === surface ? textColor : isDarkStage ? colors.surface : colors.ink;
  const pageDescColor = isDarkStage ? colors.surface : colors.secondary;
  const paragraphColor = isDarkStage ? 'rgba(255,255,255,0.74)' : colors.secondary;

  return <StageBackground style={ui.fill}>
    <SafeAreaView style={[ui.fill, { backgroundColor: defaultBackground ? 'transparent' : background }]}>
      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scrollContent, isCard && styles.scrollContentCard]}>
        {preview && <View style={ui.row}>
          <PillButton label="返回编辑" icon={<ChevronLeft size={14} color={colors.ink} />} onPress={() => router.canGoBack()
            ? router.back() : router.replace({ pathname: '/studio/[id]', params: { id } })} />
          <View style={styles.previewBadge}>
            <View style={styles.previewDot} />
            <Text style={styles.previewBadgeText}>预览模式</Text>
          </View>
        </View>}
        {loading ? <ActivityIndicator color={colors.ink} />
          : locked ? <PublicBlockedCard kind="locked" surface={surface} questionStyle={questionStyle} password={password} loadError={loadError} onPasswordChange={setPassword} onUnlock={unlock} />
          : closed ? <PublicBlockedCard kind="closed" surface={surface} questionStyle={questionStyle}
              message={pipe(schema?.settings?.closedMessage || (payload?.isFull ? '收集份数已满' : payload?.notYetOpen ? '表单尚未开放' : '该表单已暂停收集'))} />
          : !schema ? <PublicBlockedCard kind="unavailable" surface={surface} questionStyle={questionStyle} message={loadError || '表单不可用'} onRetry={() => setAttempt((value) => value + 1)} />
          : receipt ? <PublicReceiptCard schema={schema} receipt={receipt} preview={preview} surface={surface} bodyStyle={bodyStyle} questionStyle={questionStyle} pipe={pipe} onResubmit={resubmit} />
          : <>
            <CeramicCard style={surfaceCard}>
              {cover ? <Image source={cover} style={styles.coverImage} contentFit="cover" />
                : schema.cover && ['solid', 'gradient'].includes(schema.cover.style) && <View style={[styles.coverFallback, { backgroundColor: accent }]} />}
              <Text style={[questionStyle, styles.formTitle, { fontSize: 19 + sizeOffset, lineHeight: 26 + sizeOffset, fontWeight: '700' }]}>{pipe(schema.title)}</Text>
              {!!schema.description && <Text style={bodyStyle}>{pipe(schema.description)}</Text>}
              {schema.settings?.showProgressBar !== false && schema.pages.length > 0 && (
                <View style={styles.progressBlock}>
                  <Text style={styles.progressCaption}>
                    {position.page + 1} / {schema.pages.length}{isCard && cardGroups.length ? ` · ${cardIndex + 1} / ${cardGroups.length}` : ''}
                  </Text>
                  <SpringProgressBar progress={progress} accent={accent} isDark={isDarkSurface} />
                </View>
              )}
              {restored && <View style={ui.row}><Text style={bodyStyle}>已恢复草稿</Text><PillButton label="清空" onPress={() => void clear()} /></View>}
            </CeramicCard>
            <StepTransition key={`${position.page}:${cardIndex}`} direction={stepDirection} animate={hasStepped}>
              {page && (schema.pages.length > 1 || page.description) && <View style={styles.pageHeader}>
                <Text style={[questionStyle, { color: pageTitleColor }]}>{pipe(page.title)}</Text>
                {!!page.description && <Text style={[bodyStyle, { color: pageDescColor }]}>{pipe(page.description)}</Text>}
              </View>}
              {shown.map((field) => {
                if (field.type === 'divider') return <View key={field.id} style={styles.divider} />;
                if (field.type === 'paragraph') {
                  return (
                    <View key={field.id} style={styles.paragraphBlock}>
                      <Text style={[styles.paragraphText, { color: paragraphColor, fontSize: 14.5 + sizeOffset }]}>{pipe(field.label)}</Text>
                      {!!field.meta?.description && <Text style={[styles.paragraphText, { color: paragraphColor, fontSize: 13.5 + sizeOffset }]}>{pipe(field.meta.description)}</Text>}
                    </View>
                  );
                }
                return (
                  <ShakeWrapper key={field.id} hasError={Boolean(errors[field.id])} shakeTick={shakeTick}>
                    <CeramicCard style={[surfaceCard, errors[field.id] && styles.errorCard]}>
                      <Text style={questionStyle}>{pipe(field.label)}
                        {!STRUCTURE_TYPES.has(field.type) && required(field) && <Text style={styles.requiredMark}> *</Text>}</Text>
                      {!!field.meta?.description && <Text style={bodyStyle}>{pipe(field.meta.description)}</Text>}
                      <PublicFieldControl field={field} formId={id} schema={schema} payload={payload} answers={answers} values={values}
                        computedValue={logic?.computedValues[field.id]} preview={preview} uploadingFieldId={uploading} onUploadingChange={setUploading}
                        pickerFieldId={picker?.id} onOpenPicker={setPicker} other={other} onOtherChange={setOther} onWrite={write} pipe={pipe} theme={fieldTheme} />
                      {!!errors[field.id] && <Text style={styles.errorText}>{pipe(errors[field.id])}</Text>}
                    </CeramicCard>
                  </ShakeWrapper>
                );
              })}
              {wholeFormConsent && !next && <CeramicCard style={surfaceCard}><Toggle inverse={isDarkSurface} label="同意隐私政策" value={privacy} onChange={setPrivacy} /></CeramicCard>}
              {!!submitError && (
                <ShakeWrapper hasError shakeTick={shakeTick}>
                  <CeramicCard style={[surfaceCard, styles.errorCard]}><Text style={styles.errorText}>{submitError}</Text></CeramicCard>
                </ShakeWrapper>
              )}
              {!preview && schema.security?.e2eeEnabled && !globalThis.crypto?.subtle && <PillButton label="在浏览器中安全填写" tone="neutral"
                onPress={() => void Linking.openURL(apiAssetUrl('/f/' + encodeURIComponent(id))).catch(report)} />}
            </StepTransition>
            <View style={ui.row}>
              {!!trail.length && <PillButton label="上一步" disabled={busy} onPress={back} />}
              <PillButton style={[ui.fill, styles.submitBtn]} label={busy ? '提交中…' : next ? '下一步' : pipe(schema.submitLabel || '提交')} tone="primary"
                disabled={busy || Boolean(uploading)} onPress={() => void advance()} />
            </View>
          </>}
      </ScrollView>
      <PublicSelectSheet picker={picker} payload={payload} value={picker ? values[picker.id] : undefined} pipe={pipe} onSelect={write} onClose={() => setPicker(undefined)} />
    </SafeAreaView>
  </StageBackground>;
}

const styles = StyleSheet.create({
  scrollContent: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 56, gap: 14 },
  scrollContentCard: { maxWidth: 500, paddingTop: 28 },
  stepGroup: { gap: 13 },
  previewBadge: {
    minHeight: 27,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(17,19,24,0.05)',
    borderRadius: 999,
    borderCurve: 'continuous',
  },
  previewDot: { width: 4.5, height: 4.5, borderRadius: 2.25, backgroundColor: colors.sapphire },
  previewBadgeText: { fontSize: 11, fontWeight: '500', color: colors.ink, includeFontPadding: false },
  coverImage: { height: 108, borderRadius: 11, borderCurve: 'continuous' },
  coverFallback: { height: 76, borderRadius: 11, borderCurve: 'continuous' },
  formTitle: { letterSpacing: -0.5 },
  progressBlock: { gap: 5 },
  progressCaption: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.muted,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  progressTrack: { height: 3, backgroundColor: 'rgba(17,19,24,0.07)', borderRadius: 1.5, overflow: 'hidden' },
  progressTrackDark: { backgroundColor: 'rgba(255,255,255,0.14)' },
  progressFill: { width: '100%', height: 3, borderRadius: 1.5 },
  pageHeader: { gap: 4, paddingTop: 4 },
  paragraphBlock: { paddingHorizontal: 2, paddingVertical: 1, gap: 4 },
  paragraphText: { fontSize: 12.5, lineHeight: 19 },
  submitBtn: { minHeight: 40 },
  divider: { height: 1, backgroundColor: '#E6E8EC' },
  requiredMark: { color: 'rgba(220,38,38,0.55)' },
  errorCard: { borderColor: colors.danger },
  errorText: { color: colors.danger },
});
