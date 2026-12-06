import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, ArrowUp, Check, ChevronDown, CircleDot, Square } from 'lucide-react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { haptics } from '../lib/haptics';
import type { FormSchema } from '../shared/schema';
import { emptyAiThread, hasArtifactConflict, useAiStore, WORKSPACE_AI_THREAD, type AiArtifact } from '../stores/aiStore';
import { useDevModeStore } from '../stores/devModeStore';
import { useEditorStore } from '../stores/editorStore';
import { colors, hairlineWidth, typography } from '../theme/tokens';
import { AiOrbAvatar } from './AiOrbAvatar';
import { AppModalSheet, AppSwitch, CeramicCard, IconCircleButton, PillButton, SegmentedControl, useInputFocus } from './UiPrimitives';
import { fieldTypeLabel } from './FieldPickerSheet';

const starters = {
  new: ['黑客松报名', 'NPS 单题调研', '周边预购 + 自动算价', '活动签到登记'],
  refine: ['追加手写签名', '精简字段文案', '加一页补充信息', '切换单题卡片'],
};

function ModelOptions() {
  const ai = useAiStore();
  const devMode = useDevModeStore((state) => state.devMode);
  const [customOpen, setCustomOpen] = useState(false);
  const custom = ai.customLlm;

  return (
    <>
      <View style={styles.pills}>
        <PillButton label="智能自动" selected={!ai.selectedModel} tone={!ai.selectedModel ? 'selected' : 'neutral'}
          onPress={() => { ai.setSelectedModel(''); void haptics.selection(); }} />
        {ai.models.map((model) => (
          <PillButton key={model.id} label={model.label.replace(/\s+/g, ' ').trim().slice(0, 26) || '自选模型'}
            selected={ai.selectedModel === model.id} tone={ai.selectedModel === model.id ? 'selected' : 'neutral'}
            onPress={() => { ai.setSelectedModel(model.id); void haptics.selection(); }} />
        ))}
      </View>
      <View style={styles.toggle}>
        <Text style={styles.strong}>自动应用</Text>
        <View style={styles.switchTarget}>
          <AppSwitch accessibilityLabel="自动应用" value={ai.autoApply}
            onValueChange={(value) => { ai.setAutoApply(value); void haptics.selection(); }} />
        </View>
      </View>
      {devMode && (
        <>
          <PillButton label="自定义 OpenAI 端点" accessibilityState={{ expanded: customOpen }} onPress={() => setCustomOpen(!customOpen)}
            tone="selected" trailingIcon={<ChevronDown size={16} color={colors.secondary} />} />
          {customOpen && (
            <>
              <TextInput accessibilityLabel="OpenAI 接口地址" placeholder="接口地址" placeholderTextColor={colors.muted} keyboardType="url" autoCapitalize="none"
                value={custom?.baseUrl ?? ''} onChangeText={(baseUrl) => ai.setCustomLlm({ ...custom, baseUrl })} style={styles.input} />
              <TextInput accessibilityLabel="API 密钥" placeholder="API 密钥" placeholderTextColor={colors.muted} secureTextEntry autoCapitalize="none"
                value={custom?.apiKey ?? ''} onChangeText={(apiKey) => ai.setCustomLlm({ ...custom, apiKey })} style={styles.input} />
              <TextInput accessibilityLabel="自定义模型" placeholder="模型" placeholderTextColor={colors.muted} autoCapitalize="none"
                value={custom?.model ?? ''} onChangeText={(model) => ai.setCustomLlm({ ...custom, model })} style={styles.input} />
            </>
          )}
        </>
      )}
    </>
  );
}

function ArtifactContent({ artifact, tab }: { artifact: AiArtifact; tab: 'preview' | 'logic' }) {
  const devMode = useDevModeStore((state) => state.devMode);
  const schema = artifact.result.schema;
  if (tab === 'logic') {
    return (
      <>
        {schema.logicRules.length ? schema.logicRules.map((rule) => (
          <CeramicCard key={rule.id} style={styles.message}>
            <Text style={styles.strong}>{rule.name}</Text>
            <Text style={styles.small}>{rule.conditions.length} 个条件 · {rule.actions.length} 个动作</Text>
          </CeramicCard>
        )) : <Text style={styles.small}>暂无条件规则</Text>}
      </>
    );
  }
  return (
    <>
      <Text style={typography.title}>{schema.title}</Text>
      {schema.pages.map((page) => (
        <CeramicCard key={page.id} style={styles.message}>
          <Text style={styles.strong}>{page.title}</Text>
          {page.fields.filter((field) => devMode || field.type !== 'hidden').map((field) => (
            <View key={field.id} style={styles.previewField}>
              <Text style={[typography.body, styles.flex]}>{field.label}</Text>
              <Text style={styles.small}>{fieldTypeLabel(field.type)}</Text>
            </View>
          ))}
        </CeramicCard>
      ))}
    </>
  );
}

export function AiAssistantSheet({ visible, onClose, formId, currentSchema, initialPrompt, onApplied, onPreview, onLogic }: {
  visible: boolean;
  onClose: () => void;
  formId?: string;
  currentSchema?: FormSchema | null;
  initialPrompt?: string;
  onApplied?: (formId: string) => void;
  onPreview?: (schema: FormSchema) => void;
  onLogic?: (schema: FormSchema) => void;
}) {
  const ai = useAiStore();
  const threadId = formId ?? WORKSPACE_AI_THREAD;
  const thread = ai.threads[threadId] ?? emptyAiThread;
  const artifact = thread.artifact;
  const matching = ai.activeThreadId === threadId;
  const busy = ai.streamingState !== 'idle';
  const [mode, setMode] = useState<'new' | 'refine'>(formId ? 'refine' : 'new');
  const [prompt, setPrompt] = useState(initialPrompt ?? '');
  const [promptHeight, setPromptHeight] = useState(34);
  const [panel, setPanel] = useState<'chat' | 'models' | 'preview' | 'logic'>('chat');
  const [localConflict, setConflict] = useState(false);
  const editorSchema = useEditorStore((state) => state.schema);
  const conflict = localConflict || Boolean(artifact && editorSchema && editorSchema.id === formId && hasArtifactConflict(editorSchema, artifact));
  const messages = useRef<ScrollView>(null);
  const focus = useInputFocus(20);
  const reduced = useReducedMotion();
  const canSend = Boolean(prompt.trim()) && !busy && !ai.applying && artifact?.status !== 'ready';
  const sendProgress = useSharedValue(Number(canSend));
  useEffect(() => {
    sendProgress.set(reduced ? Number(canSend) : withTiming(Number(canSend), { duration: 140 }));
  }, [canSend, reduced, sendProgress]);
  const sendReady = useAnimatedStyle(() => ({ opacity: sendProgress.get() }));

  useEffect(() => {
    if (!visible) return;
    setPanel('chat');
    setConflict(false);
    setMode(formId ? 'refine' : 'new');
    void useAiStore.getState().loadThread(threadId);
    void useAiStore.getState().fetchModels();
  }, [visible, formId, threadId]);

  useEffect(() => { setPrompt(initialPrompt ?? ''); }, [threadId, initialPrompt]);

  const send = async () => {
    const text = prompt.trim();
    if (!text || busy || ai.applying || artifact?.status === 'ready') return;
    setPrompt('');
    setConflict(false);
    void haptics.light();
    await ai.sendPrompt({ threadId, prompt: text, mode, currentSchema });
    const applied = useAiStore.getState().threads[threadId]?.artifact;
    if (applied && applied !== artifact && applied.status === 'applied' && applied.appliedSchema) {
      onApplied?.(applied.appliedSchema.id);
    }
  };

  const apply = async (force?: boolean) => {
    const result = await ai.applyArtifact(threadId, force);
    setConflict(result.status === 'conflict');
    if (result.status === 'applied') {
      void haptics.success();
      onApplied?.(result.formId);
    }
  };

  const showArtifact = (tab: 'preview' | 'logic') => {
    if (!artifact) return;
    const handler = tab === 'preview' ? onPreview : onLogic;
    if (handler) handler(artifact.result.schema);
    else setPanel(tab);
  };

  const headerBack = panel !== 'chat' && (
    <IconCircleButton label="返回 AI 助手" onPress={() => setPanel('chat')}><ArrowLeft size={18} color={colors.secondary} /></IconCircleButton>
  );
  const modelLabel = ai.models.find((model) => model.id === ai.selectedModel)?.label;
  const selectedLabel = modelLabel ? modelLabel.slice(0, 16) : '智能自动';

  return (
    <AppModalSheet visible={visible} onClose={onClose} scroll={panel !== 'chat'}
      title={panel === 'chat' ? 'AI 助手' : panel === 'models' ? '选择模型' : panel === 'preview' ? '预览' : '条件逻辑'}
      headerAction={panel === 'chat'
        ? <PillButton label={selectedLabel} onPress={() => setPanel('models')} tone="selected" trailingIcon={<ChevronDown size={14} color={colors.secondary} />} />
        : headerBack}
      footer={panel === 'chat' && (
        <View style={styles.compose}>
          <TextInput
            value={prompt} onChangeText={(next) => { setPrompt(next); if (Platform.OS === 'web' && !next) setPromptHeight(34); }} maxLength={4000} multiline numberOfLines={Platform.OS === 'web' ? 1 : undefined} placeholder="你想做什么？"
            onContentSizeChange={Platform.OS === 'web' ? (e) => { setPromptHeight(Math.min(104, Math.max(34, Math.ceil(e.nativeEvent.contentSize.height)))); } : undefined}
            onFocus={focus.onFocus} onBlur={focus.onBlur}
            placeholderTextColor={colors.muted} accessibilityLabel="给 AI 助手的指令"
            style={[styles.prompt, Platform.OS === 'web' ? { height: promptHeight } : undefined]}
          />
          {busy && matching
            ? <IconCircleButton filled label="停止生成" onPress={ai.abort}><Square size={12} fill={colors.surface} color={colors.surface} /></IconCircleButton>
            : <IconCircleButton label="发送" style={styles.send} dimWhenDisabled={false} disabled={!canSend} onPress={() => { void send(); }}>
              <ArrowUp size={16} color="#8E95A3" />
              <Animated.View pointerEvents="none" style={[styles.sendReady, sendReady]}>
                <ArrowUp size={16} color={colors.surface} />
              </Animated.View>
            </IconCircleButton>}
          {focus.ring}
        </View>
      )}
    >
      {panel === 'models' && <ModelOptions />}
      {(panel === 'preview' || panel === 'logic') && artifact && <ArtifactContent artifact={artifact} tab={panel} />}
      {panel === 'chat' && <>
        <View style={styles.toolbar}>
          <View style={styles.identity}>
            <AiOrbAvatar diameter={26} interactive={false} state={matching ? ai.streamingState : 'idle'} />
            <View style={[styles.statusDot, { backgroundColor: ai.online ? colors.published : colors.muted }]} />
            <Text style={styles.small}>{ai.online ? '在线' : '离线'}</Text>
          </View>
          <SegmentedControl style={styles.modeControl} size="compact" value={mode} options={[[ 'new', '新建'], ['refine', '微调']]}
            disabledValue={formId ? undefined : 'refine'} onChange={setMode} />
        </View>
        <ScrollView ref={messages} style={styles.messages} contentContainerStyle={styles.messageStack} keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => messages.current?.scrollToEnd({ animated: false })}>
          {!thread.messages.length && (
            <View key={mode} style={styles.pills}>
              {starters[mode].map((text, index) => (
                <Animated.View key={text} entering={reduced ? undefined : FadeInDown.duration(180).delay(index * 28)}>
                  <PillButton label={text} style={styles.starter} onPress={() => { setPrompt(text); void haptics.selection(); }} />
                </Animated.View>
              ))}
            </View>
          )}
          {thread.messages.map((message, index) => (
            <View key={index} style={[styles.bubble, message.role === 'user' ? styles.userBubble : styles.assistantBubble]}>
              <Text selectable style={[typography.body, message.role === 'user' && styles.userText]}>{message.content}</Text>
            </View>
          ))}
          {matching && ai.steps.length > 0 && (
            <View style={styles.timeline}>
              {ai.steps.map((step) => (
                <View key={step.id} style={styles.timelineRow}>
                  {step.status === 'running' && busy ? <ActivityIndicator size="small" color={colors.sapphire} />
                    : step.status === 'done' ? <Check size={15} color={colors.published} /> : <CircleDot size={15} color={colors.muted} />}
                  <View style={styles.flex}>
                    <Text style={styles.strong}>{step.label}</Text>
                    {step.detail && <Text style={styles.small}>{step.detail}</Text>}
                  </View>
                </View>
              ))}
            </View>
          )}
          {matching && ai.streamText.length > 0 && <Text selectable style={typography.body}>{ai.streamText}</Text>}
          {busy && matching && !ai.steps.length && !ai.streamText && <ActivityIndicator accessibilityLabel="正在生成" color={colors.sapphire} />}
          {(matching || artifact) && ai.error && <Text accessibilityRole="alert" style={styles.error}>{ai.error}</Text>}
          {artifact && (
            <CeramicCard style={styles.artifact}>
              <Text style={styles.strong}>{artifact.result.schema.title}</Text>
              <View style={styles.pills}>
                <View style={styles.diffChip}><Text style={styles.diff}>+{artifact.diff.addedFields} 字段</Text></View>
                <View style={styles.diffChip}><Text style={styles.diff}>~{artifact.diff.changedPages} 页</Text></View>
                <View style={styles.diffChip}><Text style={styles.diff}>+{artifact.diff.addedRules} 规则</Text></View>
              </View>
              {conflict && <Text accessibilityRole="alert" style={styles.error}>有手动改动</Text>}
              <View style={styles.pills}>
                {artifact.status === 'ready' && <>
                  <PillButton label={conflict ? '仍要应用' : '应用'} tone="primary" disabled={ai.applying} onPress={() => { void apply(conflict); }} />
                  <PillButton label="丢弃" disabled={ai.applying} onPress={() => { ai.discardArtifact(threadId); setConflict(false); }} />
                </>}
                {artifact.status === 'applied' && <PillButton label="撤回" disabled={ai.applying} onPress={() => { void ai.revertArtifact(threadId); }} />}
                <PillButton label="预览" onPress={() => showArtifact('preview')} />
                <PillButton label="逻辑" onPress={() => showArtifact('logic')} />
              </View>
            </CeramicCard>
          )}
        </ScrollView>
      </>}
    </AppModalSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  modeControl: { width: 120 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  identity: { paddingLeft: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { height: 5, width: 5, borderRadius: 2.5, marginLeft: 3 },
  strong: { ...typography.body, fontWeight: '600' },
  small: { ...typography.secondary, ...typography.numbers },
  compose: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, borderRadius: 20,
    borderCurve: 'continuous', backgroundColor: '#F3F4F6', padding: 3 },
  send: { borderWidth: 0, backgroundColor: '#E2E5EB' },
  sendReady: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.obsidian, borderRadius: 17,
    borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  starter: { backgroundColor: '#F6F7F9' },
  input: { minHeight: 38, paddingVertical: 8, paddingHorizontal: 11, color: colors.ink, fontSize: 13.5, backgroundColor: colors.surface, borderRadius: 11, borderWidth: hairlineWidth, borderColor: colors.hairline },
  prompt: { ...typography.body, flex: 1, minHeight: 34, maxHeight: 104, lineHeight: 18, paddingHorizontal: 12, paddingVertical: 8, textAlignVertical: 'center', includeFontPadding: false },
  messages: { maxHeight: 390, flexShrink: 1 },
  messageStack: { gap: 10, paddingBottom: 4 },
  message: { gap: 7 },
  bubble: { maxWidth: '92%', padding: 11, borderRadius: 15 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.obsidian },
  userText: { color: colors.surface },
  assistantBubble: { alignSelf: 'flex-start', backgroundColor: colors.surface },
  timeline: { gap: 6, paddingHorizontal: 6 },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 2 },
  artifact: { gap: 9, margin: 2, padding: 11 },
  diffChip: { backgroundColor: colors.chipWash, borderRadius: 999, borderCurve: 'continuous', paddingHorizontal: 9, paddingVertical: 5 },
  diff: { ...typography.secondary, ...typography.numbers, color: colors.ink, fontWeight: '600', includeFontPadding: false },
  error: { ...typography.secondary, color: colors.danger },
  previewField: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  toggle: { minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  switchTarget: { minHeight: 44, minWidth: 50, justifyContent: 'center', alignItems: 'center' },
});
