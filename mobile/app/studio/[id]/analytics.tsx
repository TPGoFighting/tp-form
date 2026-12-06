import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { AiOrbAvatar } from '@/components/AiOrbAvatar';
import { CeramicCard, PillButton, SectionHeader } from '@/components/UiPrimitives';
import { api } from '@/lib/api';
import type { AiSubmissionInsights, AnalyticsSummary, SubmissionRecord } from '@/shared/schema';
import { summarizeChoiceField, summarizeNpsField, summarizeRatingField } from '@/shared/submissionAnalytics';
import { useDevModeStore } from '@/stores/devModeStore';
import { useEditorStore } from '@/stores/editorStore';
import { colors } from '@/theme/tokens';
import { Choices, report, StudioScreen, ui, useStudio } from './_layout';

const percent = (value: number) => `${Math.round(value * 10) / 10}%`;
function Bar({ label, value, ratio }: { label: string; value: string | number; ratio: number }) {
  return <View style={{ gap: 5 }}><View style={ui.row}><Text style={[ui.body, ui.fill]} numberOfLines={1}>{label}</Text><Text style={ui.muted}>{value}</Text></View>
    <View style={{ height: 6, backgroundColor: colors.sapphireWash, borderRadius: 8 }}>
      <View style={{ height: 6, borderRadius: 8, backgroundColor: colors.sapphire, width: `${Math.max(0, Math.min(100, ratio))}%` }} />
    </View>
  </View>;
}

function sourceLabel(source: string, devMode: boolean) {
  if (/wechat|weixin|微信/i.test(source)) return '微信';
  if (/poster|海报/i.test(source)) return '海报';
  if (/^direct$|直链/i.test(source)) return '直链';
  return devMode ? source : '其他';
}

const devices = { mobile: '手机', desktop: '桌面', tablet: '平板' };

export default function AnalyticsScreen() {
  const { id } = useStudio();
  const schema = useEditorStore((s) => s.schema?.id === id ? s.schema : null);
  const devMode = useDevModeStore((s) => s.devMode);
  const [range, setRange] = useState<'7d' | '30d' | 'all'>('7d');
  const [snapshot, setSnapshot] = useState<{ range: typeof range; data: AnalyticsSummary; responses: SubmissionRecord[] }>();
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState(false);
  const [insight, setInsight] = useState<AiSubmissionInsights>();
  const [generating, setGenerating] = useState(false);
  const generate = useCallback(async () => {
    setGenerating(true);
    try { setInsight(await api.summarizeSubmissions(id)); } catch (error) { report(error); } finally { setGenerating(false); }
  }, [id]);

  useEffect(() => {
    let active = true;
    setError(false);
    const from = range === 'all' ? undefined : new Date(Date.now() - Number.parseInt(range, 10) * 864e5).toISOString();
    const loadRows = async () => {
      const pageSize = 200;
      const first = await api.listSubmissionsPaged(id, { from, pageSize });
      const rows = [...first.items];
      for (let page = 2; active && rows.length < first.total; page++) {
        const next = await api.listSubmissionsPaged(id, { from, page, pageSize });
        if (!next.items.length) break;
        rows.push(...next.items);
      }
      return rows;
    };
    void Promise.all([api.getAnalytics(id, range), loadRows()]).then(([data, responses]) => {
      if (active) setSnapshot({ range, data, responses });
    }).catch((error) => { if (active) { setError(true); report(error); } });
    return () => { active = false; };
  }, [id, range, refresh]);

  if (!schema) return null;
  const data = snapshot?.range === range ? snapshot.data : undefined;
  const responses = snapshot?.range === range ? snapshot.responses.map((row) => row.isEncrypted ? null : row.data as Record<string, unknown>) ?? [] : [];
  const top = Math.max(1, data?.starts ?? 0, ...(data?.stepFunnel.map((step) => step.views) ?? []));
  const sourceTotals = new Map<string, number>();
  for (const source of data?.sources ?? []) {
    const label = sourceLabel(source.source, devMode);
    sourceTotals.set(label, (sourceTotals.get(label) ?? 0) + source.views);
  }
  const allSources = [...sourceTotals.values()].reduce((sum, views) => sum + views, 0);
  const allDevices = (data?.devices ?? []).reduce((sum, entry) => sum + entry.count, 0);
  const trend = data?.dailyTrend ?? [];
  const peak = Math.max(1, ...trend.map((point) => point.completions));
  const column = 312 / Math.max(1, trend.length);
  const tiles = data ? [['访问', data.views], ['开始', data.starts], ['提交', data.completions], ['完成率', percent(data.completionRate)], ['平均耗时', `${(data.avgDurationMs / 1000).toFixed(1)} 秒`]] : [];

  return <StudioScreen title="数据洞察" action={<PillButton label="刷新" onPress={() => setRefresh((value) => value + 1)} />}>
    <Choices value={range} options={[[ '7d', '7 天'], ['30d', '30 天'], ['all', '全部']]} onChange={setRange} />
    <CeramicCard style={ui.card}>
      <View style={ui.row}><AiOrbAvatar size="sm" state={generating ? 'thinking' : 'idle'} /><Text style={[ui.title, ui.fill]}>AI 助手洞察</Text>
        <PillButton label={generating ? '生成中…' : '生成洞察'} tone="primary" disabled={generating} onPress={() => void generate()} /></View>
      {insight && <><Text style={ui.body}>{insight.summary}</Text>
        <View style={ui.wrap}>{['AI 助手', ...insight.highlights].map((text, i) =>
          <Text key={i} style={[ui.muted, { backgroundColor: colors.sapphireWash, borderRadius: 10, padding: 7 }]}>{text}</Text>)}</View></>}
    </CeramicCard>
    {!data && (error ? <PillButton label="重试" onPress={() => setRefresh((value) => value + 1)} /> : <ActivityIndicator color={colors.sapphire} />)}
    {data && <>
      <View style={ui.wrap}>{tiles.map(([label, value]) => <CeramicCard key={label} style={[ui.card, { flexGrow: 1, flexBasis: '28%' }]}>
        <Text style={ui.muted}>{label}</Text><Text style={[ui.title, { fontVariant: ['tabular-nums'] }]}>{value}</Text>
      </CeramicCard>)}</View>
      <CeramicCard style={ui.card}><SectionHeader title="每日提交" />
        {trend.length ? <Svg width="100%" height={120} viewBox="0 0 320 120" accessibilityLabel={trend.map(({ date, completions }) => `${date} ${completions}`).join('，')}>
          <Line x1={4} y1={98} x2={316} y2={98} stroke={colors.iceBorder} />
          {trend.map((point, i) => <Rect key={point.date} x={4 + i * column} y={98 - 86 * point.completions / peak}
            width={Math.min(20, column * 0.72)} height={86 * point.completions / peak} rx={Math.min(3, column / 3)} fill={colors.sapphire} />)}
          <SvgText x={4} y={114} fill={colors.muted} fontSize={11}>{trend[0].date.slice(5)}</SvgText>
          {trend.length > 1 && <SvgText x={316} y={114} textAnchor="end" fill={colors.muted} fontSize={11}>{trend.at(-1)?.date.slice(5)}</SvgText>}
        </Svg> : <Text style={ui.muted}>暂无提交</Text>}
      </CeramicCard>
      <CeramicCard style={ui.card}><SectionHeader title="步骤转化" />
        {data.stepFunnel.map((step, i) => <Bar key={step.pageId} label={`P${i + 1} · ${step.pageTitle}`}
          value={step.skippedByLogic ? '逻辑跳过' : step.views || '—'} ratio={step.views / top * 100} />)}
        <Bar label="提交" value={data.completions} ratio={data.completions / top * 100} />
      </CeramicCard>
      {schema.pages.flatMap((page) => page.fields).filter((field) => ['radio', 'checkbox', 'select', 'rating', 'nps'].includes(field.type)).map((field) => {
        const rating = field.type === 'rating' ? summarizeRatingField(field, responses) : null;
        const nps = field.type === 'nps' ? summarizeNpsField(field, responses) : null;
        const rows = rating || nps ? (rating ?? nps)!.distribution.map(({ star, percentage }) => ({ option: String(star), percentage })) : summarizeChoiceField(field, responses).breakdown;
        return <CeramicCard key={field.id} style={ui.card}><SectionHeader title={field.label}
          action={rating ? <Text style={ui.body}>★ {rating.average.toFixed(1)}</Text> : nps ? <Text style={ui.body}>NPS {nps.npsScore}</Text> : undefined} />
          {rows.map((row) => <Bar key={row.option} label={row.option} value={percent(row.percentage)} ratio={row.percentage} />)}
        </CeramicCard>;
      })}
      <CeramicCard style={ui.card}><SectionHeader title="来源" />
        {sourceTotals.size ? [...sourceTotals].map(([source, views]) => <Bar key={source} label={source} value={views} ratio={allSources ? views / allSources * 100 : 0} />) : <Text style={ui.muted}>暂无数据</Text>}
      </CeramicCard>
      <CeramicCard style={ui.card}><SectionHeader title="设备" />
        {allDevices ? data.devices?.map(({ device, count }) => <Bar key={device} label={devices[device]} value={count} ratio={count / allDevices * 100} />) : <Text style={ui.muted}>暂无数据</Text>}
      </CeramicCard>
    </>}
  </StudioScreen>;
}
