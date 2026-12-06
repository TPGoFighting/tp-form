import { useCallback, useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming,
} from 'react-native-reanimated';
import { CeramicCard, PillButton, SectionHeader, SegmentedControl, ShimmerBlock } from '@/components/UiPrimitives';
import { api } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import type { AiSubmissionInsights, AnalyticsSummary, SubmissionRecord } from '@/shared/schema';
import { summarizeChoiceField, summarizeNpsField, summarizeRatingField } from '@/shared/submissionAnalytics';
import { useDevModeStore } from '@/stores/devModeStore';
import { useEditorStore } from '@/stores/editorStore';
import { colors, hairlineWidth, motion } from '@/theme/tokens';
import { report, StudioScreen, ui } from '@/components/StudioPrimitives';
import { useStudio } from './_layout';

const percent = (value: number) => `${Math.round(value * 10) / 10}%`;
function formatDuration(ms: number) {
  const seconds = ms / 1000;
  return seconds < 60 ? `${seconds.toFixed(1)} 秒` : `${Math.floor(seconds / 60)} 分 ${Math.floor(seconds % 60)} 秒`;
}

function Bar({ label, value, ratio, showPercent, index = 0 }: {
  label: string; value: string | number; ratio: number; showPercent?: boolean; index?: number;
}) {
  const reduced = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const clamped = Math.max(0, Math.min(1, ratio / 100));
  const progress = useSharedValue(reduced ? clamped : 0);

  useEffect(() => {
    if (trackWidth <= 0) return;
    if (reduced) {
      progress.set(clamped);
    } else {
      progress.set(0);
      progress.set(withDelay(
        Math.min(index, motion.staggerCap) * 35,
        withTiming(clamped, { duration: motion.barGrowMs, easing: Easing.out(Easing.cubic) }),
      ));
    }
  }, [clamped, index, progress, reduced, trackWidth]);

  const fillStyle = useAnimatedStyle(() => {
    const scale = progress.get();
    return {
      opacity: trackWidth > 0 ? 1 : 0,
      transform: [
        { translateX: -(1 - scale) * (trackWidth / 2) },
        { scaleX: scale },
      ],
    };
  }, [trackWidth]);

  return (
    <View style={styles.barBlock}>
      <View style={ui.row}>
        <Text style={[ui.body, ui.fill]} numberOfLines={1}>{label}</Text>
        <Text style={ui.muted}>{value}</Text>
        {showPercent && <Text style={styles.funnelPercent}>{percent(ratio)}</Text>}
      </View>
      <View
        style={styles.barTrack}
        onLayout={({ nativeEvent }) => setTrackWidth(nativeEvent.layout.width)}
      >
        <Animated.View style={[styles.barFill, fillStyle]} />
      </View>
    </View>
  );
}

const CHART_HEIGHT = 82;

function TrendBar({ height, active, positive, index }: {
  height: number; active: boolean; positive: boolean; index: number;
}) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      progress.set(1);
    } else {
      progress.set(0);
      progress.set(withDelay(
        Math.min(index, 14) * 25,
        withTiming(1, { duration: 440, easing: Easing.out(Easing.cubic) }),
      ));
    }
  }, [height, index, progress, reduced]);

  const animated = useAnimatedStyle(() => {
    const scale = progress.get();
    return {
      transform: [
        { translateY: (1 - scale) * (height / 2) },
        { scaleY: scale },
      ],
    };
  }, [height]);

  const backgroundColor = active ? colors.sapphire : positive ? '#2B303B' : '#E4E6EC';

  return (
    <Animated.View
      style={[
        styles.trendBar,
        {
          height,
          borderRadius: positive ? 4 : 1,
          backgroundColor,
        },
        animated,
      ]}
    />
  );
}

function DailyTrendCard({ trend, rangeKey }: {
  trend: NonNullable<AnalyticsSummary['dailyTrend']>;
  rangeKey: string;
}) {
  const [available, setAvailable] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    setSelectedIndex(null);
  }, [rangeKey, trend]);

  const peak = Math.max(0, ...trend.map((point) => point.completions));
  const peakIndex = peak > 0 ? trend.findIndex((point) => point.completions === peak) : -1;
  const activeIndex = selectedIndex !== null ? selectedIndex : peakIndex;
  const minColumn = Math.max(30, String(peak).length * 7 + 14);
  const column = available > 0 ? Math.max(minColumn, available / Math.max(1, trend.length)) : minColumn;
  const contentWidth = column * trend.length;
  const inspected = selectedIndex !== null ? trend[selectedIndex] : undefined;

  return (
    <CeramicCard style={ui.card}>
      <SectionHeader
        title="每日提交"
        action={inspected ? (
          <View style={styles.inspectChip}>
            <Text style={styles.inspectChipText}>{inspected.date.slice(5)} · {inspected.completions} 份</Text>
          </View>
        ) : undefined}
      />
      {!trend.length ? (
        <Text style={ui.muted}>暂无提交</Text>
      ) : (
        <View onLayout={({ nativeEvent }) => setAvailable(nativeEvent.layout.width)}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chartScroll}>
            <View
              style={[styles.chartInner, { width: Math.max(available, contentWidth) }]}
              accessibilityLabel={trend.map(({ date, completions }) => `${date} ${completions}`).join('，')}
            >
              <View pointerEvents="none" style={styles.chartGrid}>
                <View style={styles.gridLine} />
                <View style={styles.gridLine} />
                <View style={styles.gridBaseline} />
              </View>
              <View style={styles.barsRow}>
                {trend.map(({ date, completions }, i) => {
                  const barHeight = completions > 0 && peak > 0 ? Math.max(4, Math.round((CHART_HEIGHT - 6) * completions / peak)) : 2;
                  const isActive = i === activeIndex;
                  const anchor = activeIndex >= 0 ? activeIndex : trend.length - 1;
                  const showEdgeDate = (i === 0 || i === trend.length - 1) && Math.abs(anchor - i) * column >= 44;
                  const showDate = isActive || showEdgeDate;
                  return (
                    <Pressable
                      key={`${rangeKey}:${date}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${date} ${completions} 份`}
                      accessibilityState={{ selected: selectedIndex === i }}
                      onPress={() => {
                        void haptics.selection();
                        setSelectedIndex((current) => (current === i ? null : i));
                      }}
                      style={[styles.barCol, { width: column }]}
                    >
                      <View style={styles.countSlot}>
                        {completions > 0 && (
                          <Text
                            numberOfLines={1}
                            style={[styles.barCount, isActive && styles.barCountActive]}
                          >
                            {completions}
                          </Text>
                        )}
                      </View>
                      <View style={styles.barStage}>
                        <TrendBar
                          key={`${rangeKey}:${date}:${completions}`}
                          height={barHeight}
                          active={isActive}
                          positive={completions > 0}
                          index={i}
                        />
                      </View>
                      <View style={styles.dateSlot}>
                        {showDate && (
                          <Text
                            numberOfLines={1}
                            style={[styles.barDate, isActive && styles.barDateActive]}
                          >
                            {date.slice(5)}
                          </Text>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>
        </View>
      )}
    </CeramicCard>
  );
}

function AnalyticsSkeleton() {
  return (
    <>
      <CeramicCard style={styles.kpiCard}>
        <View style={styles.kpiRow}>
          {[0, 1, 2].map((item) => (
            <View key={item} style={[styles.kpiCell, item > 0 && styles.kpiVerticalDivider]}>
              <ShimmerBlock style={{ width: 34, height: 12, borderRadius: 6 }} />
              <ShimmerBlock style={{ width: 54, height: 26, borderRadius: 8 }} />
            </View>
          ))}
        </View>
        <View style={styles.kpiHorizontalDivider} />
        <View style={styles.kpiRow}>
          {[0, 1].map((item) => (
            <View key={item} style={[styles.kpiCell, item > 0 && styles.kpiVerticalDivider]}>
              <ShimmerBlock style={{ width: 48, height: 12, borderRadius: 6 }} />
              <ShimmerBlock style={{ width: 76, height: 26, borderRadius: 8 }} />
            </View>
          ))}
        </View>
      </CeramicCard>
      <CeramicCard style={ui.card}>
        <ShimmerBlock style={{ width: 88, height: 18, borderRadius: 7 }} />
        <View style={styles.skeletonChart}>
          {[32, 54, 42, 76, 48, 62, 36].map((h, i) => (
            <ShimmerBlock key={i} style={{ width: 14, height: h, borderRadius: 4 }} />
          ))}
        </View>
      </CeramicCard>
      <CeramicCard style={ui.card}>
        <ShimmerBlock style={{ width: 88, height: 18, borderRadius: 7 }} />
        {[0.88, 0.64, 0.42].map((w, i) => (
          <View key={i} style={{ gap: 6 }}>
            <ShimmerBlock style={{ width: `${Math.round(w * 45)}%`, height: 14, borderRadius: 6 }} />
            <ShimmerBlock style={{ width: '100%', height: 5, borderRadius: 3 }} />
          </View>
        ))}
      </CeramicCard>
    </>
  );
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
    const controller = new AbortController();
    setError(false);
    const from = range === 'all' ? undefined : new Date(Date.now() - Number.parseInt(range, 10) * 864e5).toISOString();
    void Promise.all([api.getAnalytics(id, range), api.listAllSubmissions(id, { from }, { signal: controller.signal })]).then(([data, result]) => {
      if (!controller.signal.aborted) setSnapshot({ range, data, responses: result.items });
    }).catch((error) => {
      if (!controller.signal.aborted) { setError(true); report(error); }
    });
    return () => { controller.abort(); };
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
  const topMetrics = data ? [['访问', data.views], ['开始', data.starts], ['提交', data.completions]] as const : [];
  const bottomMetrics = data ? [['完成率', percent(data.completionRate)], ['平均耗时', formatDuration(data.avgDurationMs)]] as const : [];

  return <StudioScreen title="数据洞察" formId={id} action={<PillButton label="刷新" onPress={() => setRefresh((value) => value + 1)} />}>
    <SegmentedControl value={range} options={[[ '7d', '7 天'], ['30d', '30 天'], ['all', '全部']]} onChange={setRange} />
    <CeramicCard style={ui.card}>
      <View style={ui.row}>
        <View style={styles.insightBadge}><Sparkles size={16} color={colors.sapphire} strokeWidth={1.8} /></View>
        <Text style={[ui.title, ui.fill]}>AI 助手洞察</Text>
        <PillButton label={generating ? '生成中…' : '生成洞察'} tone="primary" disabled={generating} onPress={() => void generate()} />
      </View>
      {insight && <>
        <Text style={ui.body}>{insight.summary}</Text>
        <View style={ui.wrap}>
          {insight.highlights.map((text, i) => (
            <View key={i} style={styles.highlight}><Text style={styles.highlightText}>{text}</Text></View>
          ))}
        </View>
      </>}
    </CeramicCard>
    {!data && (error ? <PillButton label="重试" onPress={() => setRefresh((value) => value + 1)} /> : <AnalyticsSkeleton />)}
    {data && <>
      <CeramicCard style={styles.kpiCard}>
        <View style={styles.kpiRow}>
          {topMetrics.map(([label, value], i) => (
            <View key={label} style={[styles.kpiCell, i > 0 && styles.kpiVerticalDivider]}>
              <Text style={styles.kpiLabel}>{label}</Text>
              <Text style={styles.kpiValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
            </View>
          ))}
        </View>
        <View style={styles.kpiHorizontalDivider} />
        <View style={styles.kpiRow}>
          {bottomMetrics.map(([label, value], i) => (
            <View key={label} style={[styles.kpiCell, i > 0 && styles.kpiVerticalDivider]}>
              <Text style={styles.kpiLabel}>{label}</Text>
              <Text style={styles.kpiValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
            </View>
          ))}
        </View>
      </CeramicCard>
      <DailyTrendCard trend={trend} rangeKey={`${range}:${refresh}`} />
      <CeramicCard style={ui.card}><SectionHeader title="步骤转化" />
        {data.stepFunnel.map((step, i) => <Bar key={step.pageId} index={i} label={`P${i + 1} · ${step.pageTitle}`}
          value={step.skippedByLogic ? '逻辑跳过' : step.views || '—'} ratio={step.views / top * 100} showPercent />)}
        <Bar index={data.stepFunnel.length} label="提交" value={data.completions} ratio={data.completions / top * 100} showPercent />
      </CeramicCard>
      {schema.pages.flatMap((page) => page.fields).filter((field) => ['radio', 'checkbox', 'select', 'rating', 'nps'].includes(field.type)).map((field) => {
        const rating = field.type === 'rating' ? summarizeRatingField(field, responses) : null;
        const nps = field.type === 'nps' ? summarizeNpsField(field, responses) : null;
        const rows = rating || nps ? (rating ?? nps)!.distribution.map(({ star, percentage }) => ({ option: String(star), percentage })) : summarizeChoiceField(field, responses).breakdown;
        return <CeramicCard key={field.id} style={ui.card}><SectionHeader title={field.label}
          action={rating ? <Text style={ui.body}>★ {rating.average.toFixed(1)}</Text> : nps ? <Text style={ui.body}>NPS {nps.npsScore}</Text> : undefined} />
          {rows.map((row, i) => <Bar key={row.option} index={i} label={row.option} value={percent(row.percentage)} ratio={row.percentage} />)}
        </CeramicCard>;
      })}
      <CeramicCard style={ui.card}><SectionHeader title="来源" />
        {sourceTotals.size ? [...sourceTotals].map(([source, views], i) => <Bar key={source} index={i} label={source} value={views} ratio={allSources ? views / allSources * 100 : 0} />) : <Text style={ui.muted}>暂无数据</Text>}
      </CeramicCard>
      <CeramicCard style={ui.card}><SectionHeader title="设备" />
        {allDevices ? data.devices?.map(({ device, count }, i) => <Bar key={device} index={i} label={devices[device]} value={count} ratio={count / allDevices * 100} />) : <Text style={ui.muted}>暂无数据</Text>}
      </CeramicCard>
    </>}
  </StudioScreen>;
}

const styles = StyleSheet.create({
  insightBadge: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    borderCurve: 'continuous',
    backgroundColor: '#F2F3F6',
  },
  highlight: {
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  highlightText: { ...ui.muted, color: colors.secondary, includeFontPadding: false },
  kpiCard: { padding: 0, overflow: 'hidden' },
  kpiRow: { flexDirection: 'row', alignItems: 'stretch' },
  kpiCell: { flex: 1, paddingVertical: 11, paddingHorizontal: 12, gap: 3 },
  kpiVerticalDivider: { borderLeftWidth: hairlineWidth, borderLeftColor: colors.hairline },
  kpiHorizontalDivider: { height: hairlineWidth, backgroundColor: colors.hairline },
  kpiLabel: { fontSize: 11, fontWeight: '500', color: colors.muted, includeFontPadding: false },
  kpiValue: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.ink,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  barBlock: { gap: 5 },
  barTrack: { height: 3.5, backgroundColor: '#EFF0F3', borderRadius: 2, overflow: 'hidden' },
  barFill: { width: '100%', height: 3.5, borderRadius: 2, backgroundColor: colors.ink },
  funnelPercent: { fontSize: 12, color: colors.ink, fontWeight: '600', minWidth: 44, textAlign: 'right', fontVariant: ['tabular-nums'], includeFontPadding: false },
  inspectChip: {
    backgroundColor: colors.chipWash,
    borderRadius: 999,
    borderCurve: 'continuous',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  inspectChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  chartScroll: { flexGrow: 0, flexShrink: 0 },
  chartInner: { position: 'relative', paddingTop: 2 },
  chartGrid: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 22,
    height: CHART_HEIGHT,
    justifyContent: 'space-between',
  },
  gridLine: {
    height: hairlineWidth,
    borderBottomWidth: hairlineWidth,
    borderBottomColor: '#E6E8EC',
    borderStyle: 'dashed',
  },
  gridBaseline: { height: 1, backgroundColor: '#E6E8EC' },
  barsRow: { flexDirection: 'row', alignItems: 'flex-end' },
  barCol: { alignItems: 'center' },
  countSlot: { height: 20, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 3 },
  barCount: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.secondary,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  barCountActive: { color: colors.sapphire, fontWeight: '700' },
  barStage: { height: CHART_HEIGHT, justifyContent: 'flex-end', alignItems: 'center' },
  trendBar: { width: 10, borderCurve: 'continuous' },
  dateSlot: { height: 22, justifyContent: 'center', alignItems: 'center' },
  barDate: {
    fontSize: 11,
    fontWeight: '400',
    color: colors.muted,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  barDateActive: { color: colors.sapphire, fontWeight: '600' },
  skeletonChart: {
    height: 96,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8EC',
  },
});
