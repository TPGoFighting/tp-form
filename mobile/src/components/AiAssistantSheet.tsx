import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { ArrowLeft, ArrowUp, Check, ChevronDown, CircleDot, Square } from 'lucide-react-native';
import { brandAiCopy } from '../lib/api';
import { haptics } from '../lib/haptics';
import type { FormSchema } from '../shared/schema';
import { emptyAiThread, hasArtifactConflict, useAiStore, WORKSPACE_AI_THREAD, type AiArtifact } from '../stores/aiStore';
import { useDevModeStore } from '../stores/devModeStore';
import { useEditorStore } from '../stores/editorStore';
import { colors, hairlineWidth, typography } from '../theme/tokens';
import { AiOrbAvatar } from './AiOrbAvatar';
import { AppModalSheet, CeramicCard, IconCircleButton, PillButton } from './UiPrimitives';
import { fieldTypeLabel } from './FieldPickerSheet';

const starters = ['黑客松报名', 'NPS 单题调研', '周边预购 + 自动算价', '追加手写签名'] as const;

function ModelOptions() {
  const ai = useAiStore();
  const devMode = useDevModeStore((state) => state.devMode);
  const [customOpen, setCustomOpen] = useState(false);
  const custom = ai.customLlm;

  return (
    <>
      <View style={styles.pills}>
        <PillButton label="智能自动" selected={!ai.selectedModel} tone={!ai.selectedModel ? 'accent' : 'neutral'}
          onPress={() => { ai.setSelectedModel(''); void haptics.selection(); }} />
        {ai.models.map((model) => (
          <PillButton key={model.id} label={brandAiCopy(model.label).replace(/\s+/g, ' ').trim().slice(0, 26) || '自选模型'}
            selected={ai.selectedModel === model.id} tone={ai.selectedModel === model.id ? 'accent' : 'neutral'}
            onPress={() => { ai.setSelectedModel(model.id); void haptics.selection(); }} />
        ))}
      </View>
      <View style={styles.toggle}>
        <Text style={styles.strong}>自动应用</Text>
        <View style={styles.switchTarget}>
          <Switch accessibilityLabel="自动应用" value={ai.autoApply} trackColor={{ true: colors.sapphire, false: colors.iceBorder }}
            onValueChange={(value) => { ai.setAutoApply(value); void haptics.selection(); }} />
        </View>
      </View>
      {devMode && (
        <>
          <PillButton label="自定义 OpenAI 端点" accessibilityState={{ expanded: customOpen }} onPress={() => setCustomOpen(!customOpen)}
            icon={<ChevronDown size={16} color={colors.secondary} />} />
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
            <Text style={styles.strong}>{brandAiCopy(rule.name)}</Text>
            <Text style={styles.small}>{rule.conditions.length} 个条件 · {rule.actions.length} 个动作</Text>
          </CeramicCard>
        )) : <Text style={styles.small}>暂无条件规则</Text>}
      </>
    );
  }
  return (
    <>
      <Text style={typography.title}>{brandAiCopy(schema.title)}</Text>
      {schema.pages.map((page) => (
        <CeramicCard key={page.id} style={styles.message}>
          <Text style={styles.strong}>{brandAiCopy(page.title)}</Text>
          {page.fields.filter((field) => devMode || field.type !== 'hidden').map((field) => (
            <View key={field.id} style={styles.previewField}>
              <Text style={[typography.body, styles.flex]}>{brandAiCopy(field.label)}</Text>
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
  const [panel, setPanel] = useState<'chat' | 'models' | 'preview' | 'logic'>('chat');
  const [localConflict, setConflict] = useState(false);
  const editorSchema = useEditorStore((state) => state.schema);
  const conflict = localConflict || Boolean(artifact && editorSchema && editorSchema.id === formId && hasArtifactConflict(editorSchema, artifact));
  const messages = useRef<ScrollView>(null);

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
  const selectedLabel = modelLabel ? brandAiCopy(modelLabel).slice(0, 16) : '智能自动';

  return (
    <AppModalSheet visible={visible} onClose={onClose} scroll={panel !== 'chat'}
      title={panel === 'chat' ? 'AI 助手' : panel === 'models' ? '选择模型' : panel === 'preview' ? '预览' : '条件逻辑'}
      headerAction={panel === 'chat'
        ? <PillButton label={selectedLabel} onPress={() => setPanel('models')} icon={<ChevronDown size={14} color={colors.secondary} />} />
        : headerBack}
      footer={panel === 'chat' && (
        <View style={styles.compose}>
          <TextInput
            value={prompt} onChangeText={setPrompt} maxLength={4000} multiline placeholder="你想做什么？"
            placeholderTextColor={colors.muted} accessibilityLabel="给 AI 助手的指令" style={[styles.input, styles.prompt]}
          />
          {busy && matching
            ? <IconCircleButton filled label="停止生成" onPress={ai.abort}><Square size={15} fill={colors.surface} color={colors.surface} /></IconCircleButton>
            : <IconCircleButton filled label="发送" disabled={!prompt.trim() || busy || ai.applying || artifact?.status === 'ready'} onPress={() => { void send(); }}>
              <ArrowUp size={20} color={colors.surface} />
            </IconCircleButton>}
        </View>
      )}
    >
      {panel === 'models' && <ModelOptions />}
      {(panel === 'preview' || panel === 'logic') && artifact && <ArtifactContent artifact={artifact} tab={panel} />}
      {panel === 'chat' && <>
        <View style={styles.toolbar}>
          <View style={styles.identity}>
            <AiOrbAvatar size="sm" interactive={false} state={matching ? ai.streamingState : 'idle'} />
            <View style={[styles.statusDot, { backgroundColor: ai.online ? colors.published : colors.muted }]} />
            <Text style={styles.small}>{ai.online ? '在线' : '离线'}</Text>
          </View>
          <View style={styles.pills}>
            <PillButton label="新建" selected={mode === 'new'} tone={mode === 'new' ? 'accent' : 'neutral'} onPress={() => setMode('new')} />
            <PillButton label="微调" selected={mode === 'refine'} tone={mode === 'refine' ? 'accent' : 'neutral'} disabled={!formId}
              onPress={() => setMode('refine')} />
          </View>
        </View>
        <ScrollView ref={messages} style={styles.messages} contentContainerStyle={styles.messageStack} keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => messages.current?.scrollToEnd({ animated: false })}>
          {!thread.messages.length && (
            <View style={styles.pills}>
              {starters.map((text) => <PillButton key={text} label={text} onPress={() => {
                if (text === '追加手写签名' && formId) setMode('refine');
                setPrompt(text);
              }} />)}
            </View>
          )}
          {thread.messages.map((message, index) => (
            <View key={index} style={[styles.bubble, message.role === 'user' ? styles.userBubble : styles.assistantBubble]}>
              <Text selectable style={typography.body}>{brandAiCopy(message.content)}</Text>
            </View>
          ))}
          {matching && ai.steps.length > 0 && (
            <View style={styles.timeline}>
              {ai.steps.map((step) => (
                <View key={step.id} style={styles.timelineRow}>
                  {step.status === 'running' && busy ? <ActivityIndicator size="small" color={colors.sapphire} />
                    : step.status === 'done' ? <Check size={15} color={colors.published} /> : <CircleDot size={15} color={colors.muted} />}
                  <View style={styles.flex}>
                    <Text style={styles.strong}>{brandAiCopy(step.label)}</Text>
                    {step.detail && <Text style={styles.small}>{brandAiCopy(step.detail)}</Text>}
                  </View>
                </View>
              ))}
            </View>
          )}
          {matching && ai.streamText.length > 0 && <Text selectable style={typography.body}>{brandAiCopy(ai.streamText)}</Text>}
          {busy && matching && !ai.steps.length && !ai.streamText && <ActivityIndicator accessibilityLabel="正在生成" color={colors.sapphire} />}
          {(matching || artifact) && ai.error && <Text accessibilityRole="alert" style={styles.error}>{brandAiCopy(ai.error)}</Text>}
          {artifact && (
            <CeramicCard style={styles.artifact}>
              <Text style={styles.strong}>{brandAiCopy(artifact.result.schema.title)}</Text>
              <View style={styles.pills}>
                <Text style={styles.diff}>+{artifact.diff.addedFields} 字段</Text>
                <Text style={styles.diff}>~{artifact.diff.changedPages} 页</Text>
                <Text style={styles.diff}>+{artifact.diff.addedRules} 规则</Text>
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
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4 },
  statusDot: { height: 6, width: 6, borderRadius: 3, marginLeft: 4 },
  strong: { ...typography.body, fontWeight: '700' },
  small: { ...typography.secondary, ...typography.numbers },
  compose: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { minHeight: 44, paddingVertical: 10, paddingHorizontal: 12, color: colors.ink, fontSize: 15, backgroundColor: colors.surface, borderRadius: 15, borderWidth: hairlineWidth, borderColor: colors.hairline },
  prompt: { flex: 1, maxHeight: 116, textAlignVertical: 'center' },
  messages: { maxHeight: 390, flexShrink: 1 },
  messageStack: { gap: 10, paddingBottom: 4 },
  message: { gap: 7 },
  bubble: { maxWidth: '92%', padding: 11, borderRadius: 15 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.sapphireWash },
  assistantBubble: { alignSelf: 'flex-start', backgroundColor: colors.surface },
  timeline: { gap: 6, paddingHorizontal: 6 },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 2 },
  artifact: { gap: 9, margin: 2, padding: 11 },
  diff: { ...typography.secondary, ...typography.numbers, color: colors.sapphire, fontWeight: '700', padding: 5 },
  error: { ...typography.secondary, color: colors.danger },
  previewField: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  toggle: { minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  switchTarget: { minHeight: 44, minWidth: 50, justifyContent: 'center', alignItems: 'center' },
});
