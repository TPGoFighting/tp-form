import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  Monitor,
  PenTool,
  Save,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
} from 'lucide-react';
import { useDevMode } from '../core/stores/devModeStore.ts';
import { useStudioStore } from '../core/stores/studioStore.ts';
import { api } from '../core/api.ts';
import { fieldRegistry } from '../core/registry.ts';
import { decryptSubmissionPayload } from '../shared/crypto.ts';
import type {
  AiSubmissionInsights,
  AnalyticsSummary,
  ArchivedFieldRef,
  EncryptedEnvelope,
  FormField,
  SubmissionRecord,
  SubmissionStatus,
  UploadedFileRef,
} from '../shared/schema.ts';
import {
  summarizeChoiceField,
  summarizeNpsField,
  summarizeRatingField,
} from '../shared/submissionAnalytics.ts';
import { StudioSheet } from './studio/StudioSheet.tsx';
import { SmoothNumber, SpecularSurface } from './ui/FrostedGlass.tsx';
import { SPRING_SNAPPY } from './ui/motion.ts';

type DataView = 'summary' | 'responses';
type AnalyticsRange = '7d' | '30d' | 'all';
type StatusFilter = 'all' | SubmissionStatus;

const PAGE_SIZE = 25;
const STRUCTURE_TYPES = new Set(['heading', 'paragraph', 'divider']);

const dateTime = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'medium', hour12: false });
const percentFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
const numberFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });

const paymentLabels: Record<SubmissionRecord['paymentStatus'], string> = {
  none: '无',
  paid: '已支付',
  pending: '待支付',
  failed: '支付失败',
  demo: '演示支付',
};

const statusMeta: Record<SubmissionStatus, { label: string; cls: string }> = {
  new: { label: '新提交', cls: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]' },
  pending: { label: '待审核', cls: 'border-[#FCD34D] bg-[#FFFBEB] text-[#B45309]' },
  approved: { label: '已通过', cls: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]' },
  rejected: { label: '已拒绝', cls: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]' },
};

const statusFilterOptions: ReadonlyArray<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'new', label: '新提交' },
  { id: 'pending', label: '待审核' },
  { id: 'approved', label: '已通过' },
  { id: 'rejected', label: '已拒绝' },
];

const rangeOptions: ReadonlyArray<{ id: AnalyticsRange; label: string }> = [
  { id: '7d', label: '7天' },
  { id: '30d', label: '30天' },
  { id: 'all', label: '全部' },
];

const deviceMeta: Record<'mobile' | 'tablet' | 'desktop', { label: string; icon: typeof Smartphone }> = {
  mobile: { label: '手机', icon: Smartphone },
  tablet: { label: '平板', icon: Tablet },
  desktop: { label: '桌面', icon: Monitor },
};

const sentimentMeta: Record<'positive' | 'neutral' | 'negative', { label: string; cls: string }> = {
  positive: { label: '正向', cls: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]' },
  neutral: { label: '中性', cls: 'border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]' },
  negative: { label: '负向', cls: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]' },
};

const frostedInputClass =
  'min-h-11 w-full min-w-0 rounded-xl border border-[#BFD3EE]/80 bg-white/85 px-3 py-2 text-base text-[#121A2B] placeholder:text-[#64748B] outline-none transition-[border-color,box-shadow,background-color] focus:border-[#3B82F6] focus:bg-white focus:ring-3 focus:ring-[#3B82F6]/12 sm:min-h-9 sm:text-sm';
const frostedButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#BFD3EE]/80 bg-white/85 px-3 text-xs font-medium text-[#121A2B] transition-[border-color,background-color,transform] hover:border-[#3B82F6] hover:bg-[#EFF6FF]/75 active:scale-[0.97] disabled:opacity-40 sm:min-h-9';

function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? dateTime.format(date) : value;
}

function formatDuration(ms?: number | null): string {
  if (ms == null || !Number.isFinite(ms) || ms <= 0) return '—';
  if (ms < 1000) return '< 1 秒';
  const totalSec = Math.round(ms / 1000);
  if (totalSec < 60) return `${totalSec} 秒`;
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) return mins > 0 ? `${hours} 小时 ${mins} 分` : `${hours} 小时`;
  return secs > 0 ? `${mins} 分 ${secs} 秒` : `${mins} 分`;
}

function formatFileSize(bytes?: number): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isSignatureDataUrl(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('data:image/');
}

function isFileRef(value: unknown): value is UploadedFileRef {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof (value as UploadedFileRef).name === 'string' &&
    (value as UploadedFileRef).name.length > 0
  );
}

function parseFileRefs(value: unknown): UploadedFileRef[] {
  if (Array.isArray(value)) return value.filter(isFileRef);
  if (isFileRef(value)) return [value];
  return [];
}

function formatAnswer(field: Pick<FormField, 'type'>, value: unknown): string {
  if (value == null) return '';
  if (field.type === 'signature' && isSignatureDataUrl(value)) return '[手写签名]';
  if (field.type === 'file') {
    const files = parseFileRefs(value);
    if (files.length > 0) {
      return files.map((f) => (f.url ? `${f.name} (${f.url})` : f.name)).join('; ');
    }
  }
  const plugin = fieldRegistry.get(field.type);
  return plugin ? plugin.serializeForExport(value) : String(value);
}

function sanitizeCsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

function SummaryBar({ label, count, percentage }: { label: string; count: number; percentage: number }) {
  return (
    <li className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="min-w-0 break-words font-medium text-[#121A2B]">{label}</span>
        <span className="flex shrink-0 gap-2 font-mono tabular-nums text-[#64748B]">
          <span>{count}</span>
          <span className="min-w-12 text-right">{percentFormat.format(percentage)}%</span>
        </span>
      </div>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-[#E2ECF9]">
        <div
          className="summary-bar-fill h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA]"
          style={{ width: `${percentage}%`, transformOrigin: 'left center' }}
        />
      </div>
    </li>
  );
}

function FieldSummaryCard({ field, rows }: { field: FormField; rows: Array<Record<string, unknown> | null> }) {
  const rating = field.type === 'rating' ? summarizeRatingField(field, rows) : null;
  const choice = rating ? null : summarizeChoiceField(field, rows);
  const answeredCount = rating?.answeredCount ?? choice?.answeredCount ?? 0;
  return (
    <article className="tp-ceramic-card min-w-0 rounded-2xl p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="min-w-0 break-words text-sm font-semibold text-[#121A2B]">{field.label}</h2>
        <span className="shrink-0 rounded-full border border-[#BFD3EE]/70 bg-[#EFF6FF]/80 px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#2563EB]">
          {answeredCount} 人作答
        </span>
      </div>
      {rating && (
        <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-[#121A2B]">
          {answeredCount ? (
            <SmoothNumber
              value={rating.average}
              format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
            />
          ) : (
            '—'
          )}
          <span className="ml-1.5 text-base font-medium text-[#64748B]">
            / {(field.meta?.maxRating ?? 5).toFixed(1)}
          </span>
        </p>
      )}
      <ul className="mt-4 space-y-3">
        {rating?.distribution.map(({ star, count, percentage }) => (
          <SummaryBar key={star} label={`${star} 星`} count={count} percentage={percentage} />
        ))}
        {choice?.breakdown.map(({ option, count, percentage }) => (
          <SummaryBar key={option} label={option} count={count} percentage={percentage} />
        ))}
      </ul>
    </article>
  );
}

function NpsSummaryCard({ field, rows }: { field: FormField; rows: Array<Record<string, unknown> | null> }) {
  const nps = summarizeNpsField(field, rows);
  const total = nps.answeredCount;
  const promoterPct = total ? Math.round((nps.promoters / total) * 100) : 0;
  const passivePct = total ? Math.round((nps.passives / total) * 100) : 0;
  const detractorPct = total ? Math.max(0, 100 - promoterPct - passivePct) : 0;
  const orderedDist = [...nps.distribution].sort((a, b) => a.star - b.star);
  const maxBar = Math.max(1, ...orderedDist.map((d) => d.count));
  const scoreColor =
    !total ? 'text-[#121A2B]' : nps.npsScore >= 30 ? 'text-[#059669]' : nps.npsScore >= 0 ? 'text-[#2563EB]' : 'text-[#DC2626]';

  return (
    <article className="tp-ceramic-card min-w-0 rounded-2xl p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="min-w-0 break-words text-sm font-semibold text-[#121A2B]">{field.label}</h2>
        <span className="shrink-0 rounded-full border border-[#BFD3EE]/70 bg-[#EFF6FF]/80 px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#2563EB]">
          NPS · {total} 人
        </span>
      </div>
      <div className="mt-3 flex items-baseline gap-3">
        <span className={`text-3xl font-bold tracking-tight tabular-nums ${scoreColor}`}>
          {total ? (nps.npsScore > 0 ? `+${nps.npsScore}` : nps.npsScore) : '—'}
        </span>
        {total > 0 && (
          <span className="text-xs tabular-nums text-[#64748B]">均值 {nps.average.toFixed(1)} / 10</span>
        )}
      </div>

      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-[#E2ECF9]">
        {total > 0 && (
          <>
            <div style={{ width: `${detractorPct}%` }} className="bg-[#F87171]" title={`贬损者 ${detractorPct}%`} />
            <div style={{ width: `${passivePct}%` }} className="bg-[#94A3B8]" title={`中立者 ${passivePct}%`} />
            <div style={{ width: `${promoterPct}%` }} className="bg-[#10B981]" title={`推荐者 ${promoterPct}%`} />
          </>
        )}
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-2 text-[11px] tabular-nums text-[#475569]">
        <span>贬损 (0–6): {nps.detractors} ({detractorPct}%)</span>
        <span>中立 (7–8): {nps.passives} ({passivePct}%)</span>
        <span className="font-medium text-[#059669]">推荐 (9–10): {nps.promoters} ({promoterPct}%)</span>
      </div>

      <div className="mt-4 grid grid-cols-11 items-end gap-1 pt-2">
        {orderedDist.map(({ star, count }) => {
          const h = count > 0 ? Math.max(14, Math.round((count / maxBar) * 48)) : 4;
          const barColor = star >= 9 ? 'bg-[#10B981]' : star >= 7 ? 'bg-[#94A3B8]' : 'bg-[#F87171]/85';
          return (
            <div key={star} className="flex flex-col items-center gap-1" title={`${star} 分：${count} 人`}>
              <div className={`w-full rounded-t-sm ${count > 0 ? barColor : 'bg-[#E2ECF9]'}`} style={{ height: `${h}px` }} />
              <span className="font-mono text-[10px] tabular-nums text-[#64748B]">{star}</span>
            </div>
          );
        })}
      </div>
    </article>
  );
}

function DailyTrendChart({ data }: { data: NonNullable<AnalyticsSummary['dailyTrend']> }) {
  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.views, d.completions)));
  const totalViews = data.reduce((sum, d) => sum + d.views, 0);
  const totalCompletions = data.reduce((sum, d) => sum + d.completions, 0);
  const labelStep = data.length > 18 ? 5 : data.length > 10 ? 3 : 1;

  return (
    <div className="tp-ceramic-card rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-[#121A2B]">每日趋势</div>
        <div className="flex items-center gap-4 text-[11px] tabular-nums text-[#475569]">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-xs bg-[#BFDBFE]" />
            访问 {totalViews}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-xs bg-[#2563EB]" />
            提交 {totalCompletions}
          </span>
        </div>
      </div>
      <div className="flex h-36 items-end gap-1 sm:gap-1.5" role="img" aria-label="每日访问与提交趋势图">
        {data.map((point, idx) => {
          const viewH = point.views > 0 ? Math.max(6, Math.round((point.views / maxVal) * 112)) : 2;
          const compH = point.completions > 0 ? Math.max(6, Math.round((point.completions / maxVal) * 112)) : 0;
          const showLabel = idx % labelStep === 0 || idx === data.length - 1;
          return (
            <div
              key={point.date}
              className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              title={`${point.date} · 访问 ${point.views} · 提交 ${point.completions}`}
            >
              <div className="relative flex w-full flex-1 items-end justify-center">
                <div
                  className="w-full max-w-6 rounded-t-md bg-[#BFDBFE]/80 transition-colors group-hover:bg-[#93C5FD]"
                  style={{ height: `${viewH}px` }}
                />
                {compH > 0 && (
                  <div
                    className="absolute bottom-0 w-[62%] max-w-4 rounded-t-sm bg-gradient-to-t from-[#1D4ED8] to-[#3B82F6]"
                    style={{ height: `${compH}px` }}
                  />
                )}
              </div>
              <span className="h-3.5 font-mono text-[9px] tabular-nums text-[#64748B]">
                {showLabel ? point.date.slice(5) : ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SummarySkeleton() {
  return (
    <div role="status" aria-label="加载统计数据" className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="tp-shimmer h-24 rounded-2xl border border-[#BFD3EE]/60" />
        ))}
      </div>
      <div className="tp-shimmer h-48 rounded-2xl border border-[#BFD3EE]/60" />
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="tp-shimmer h-56 rounded-2xl border border-[#BFD3EE]/60 lg:col-span-8" />
        <div className="tp-shimmer h-56 rounded-2xl border border-[#BFD3EE]/60 lg:col-span-4" />
      </div>
    </div>
  );
}

function TableCellValue({ field, value }: { field: FormField; value: unknown }) {
  if (field.type === 'signature' && isSignatureDataUrl(value)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFD3EE]/70 bg-white px-1.5 py-0.5">
        <img src={value} alt="手写签名" className="h-5 w-12 object-contain" />
        <span className="text-[10px] text-[#64748B]">签名</span>
      </span>
    );
  }
  if (field.type === 'file') {
    const files = parseFileRefs(value);
    if (files.length > 0) {
      return (
        <span className="inline-flex max-w-40 items-center gap-1 rounded-full border border-[#BFD3EE]/75 bg-[#F5F9FF] px-2 py-0.5 text-[11px] text-[#1D4ED8]">
          <FileText className="size-3 shrink-0" />
          <span className="truncate">{files.length === 1 ? files[0].name : `${files.length} 个附件`}</span>
        </span>
      );
    }
  }
  const text = formatAnswer(field, value);
  return <span className="block max-w-48 truncate">{text || '—'}</span>;
}

function DetailAnswerValue({
  field,
  value,
  submissionId,
}: {
  field: Pick<FormField, 'id' | 'type' | 'label'>;
  value: unknown;
  submissionId: string;
}) {
  if (field.type === 'signature' && isSignatureDataUrl(value)) {
    return (
      <div className="mt-1.5 space-y-2">
        <div className="inline-block overflow-hidden rounded-xl border border-[#BFD3EE]/80 bg-white p-3 shadow-2xs">
          <img src={value} alt="手写签名" className="max-h-36 max-w-full object-contain" />
        </div>
        <div>
          <button
            type="button"
            onClick={() => downloadDataUrl(value, `signature-${submissionId}-${field.id}.png`)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#BFD3EE]/80 bg-white px-3 text-xs font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8] sm:min-h-8"
          >
            <PenTool className="size-3 text-[#2563EB]" />
            下载签名 PNG
          </button>
        </div>
      </div>
    );
  }

  if (field.type === 'file') {
    const files = parseFileRefs(value);
    if (files.length === 0) return <span className="text-[#94A3B8]">—</span>;
    return (
      <div className="mt-1.5 space-y-2">
        {files.map((file, idx) => {
          const isImage = typeof file.type === 'string' && file.type.startsWith('image/');
          const previewSrc = file.url
            ? `${file.url}${file.url.includes('?') ? '&' : '?'}preview=1`
            : file.dataUrl;
          const downloadHref = file.url || file.dataUrl;
          const sizeText = formatFileSize(file.size);
          return (
            <div
              key={`${file.name}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BFD3EE]/75 bg-white/90 p-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {isImage && previewSrc ? (
                  <img
                    src={previewSrc}
                    alt={file.name}
                    className="size-12 shrink-0 rounded-lg border border-[#DCE7F7] object-cover"
                  />
                ) : (
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#DCE7F7] bg-[#F5F9FF] text-[#2563EB]">
                    <FileText className="size-4" />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#121A2B]">{file.name}</p>
                  {sizeText && <p className="font-mono text-[11px] text-[#64748B]">{sizeText}</p>}
                </div>
              </div>
              {downloadHref && (
                <a
                  href={downloadHref}
                  download={file.name}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-[#BFD3EE]/80 bg-[#F5F9FF] px-2.5 text-xs font-medium text-[#1D4ED8] transition-colors hover:border-[#3B82F6] hover:bg-[#EFF6FF] sm:min-h-8"
                >
                  <Download className="size-3" />
                  下载附件
                </a>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  const text = formatAnswer(field, value);
  return <span className="break-words whitespace-pre-wrap">{text || '—'}</span>;
}

type ConfirmDialogState =
  | { type: 'single'; id: string; label: string }
  | { type: 'bulk'; ids: string[] }
  | { type: 'dsar'; query: string }
  | null;

export function DataAnalyticsView() {
  const devMode = useDevMode();
  const form = useStudioStore((state) => state.form);
  const formId = form?.id;
  const privateKey = useStudioStore((state) => (formId ? state.privateKeys[formId] : undefined));
  const cachePrivateKey = useStudioStore((state) => state.cachePrivateKey);
  const analyticsRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const rowTriggerRef = useRef<HTMLButtonElement | null>(null);

  const [view, setView] = useState<DataView>('summary');
  const [range, setRange] = useState<AnalyticsRange>('all');
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [summarySubs, setSummarySubs] = useState<SubmissionRecord[]>([]);
  const [summaryLoading, setSummaryLoading] = useState(true);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [pagedItems, setPagedItems] = useState<SubmissionRecord[]>([]);
  const [pagedTotal, setPagedTotal] = useState(0);
  const [serverArchivedFields, setServerArchivedFields] = useState<ArchivedFieldRef[]>([]);
  const [tableLoading, setTableLoading] = useState(true);

  const [decryptedMap, setDecryptedMap] = useState<Record<string, Record<string, unknown>>>({});
  const [decryptFailedIds, setDecryptFailedIds] = useState<Set<string>>(() => new Set());

  const [hiddenColumnIds, setHiddenColumnIds] = useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<SubmissionStatus>('new');
  const [draftNotes, setDraftNotes] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const [confirmState, setConfirmState] = useState<ConfirmDialogState>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [revision, setRevision] = useState(0);
  const [dsarQuery, setDsarQuery] = useState('');
  const [dsarMsg, setDsarMsg] = useState<string | null>(null);

  const [aiInsights, setAiInsights] = useState<AiSubmissionInsights | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // Debounce search query
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [search]);

  // Reset form-scoped state on form switch
  useEffect(() => {
    setPage(1);
    setSelectedIds(new Set());
    setSelectedId(null);
    setHiddenColumnIds(new Set());
    setAiInsights(null);
    setDecryptedMap({});
    setDecryptFailedIds(new Set());
  }, [formId]);

  // Fetch summary analytics + sample rows for choice/rating/NPS charts
  useEffect(() => {
    if (!formId) return;
    let cancelled = false;
    setSummaryLoading(true);
    const from =
      range === '7d'
        ? new Date(Date.now() - 7 * 86_400_000).toISOString()
        : range === '30d'
          ? new Date(Date.now() - 30 * 86_400_000).toISOString()
          : undefined;
    void Promise.all([
      api.getAnalytics(formId, range),
      api.listSubmissionsPaged(formId, { page: 1, pageSize: 200, from }),
    ])
      .then(([stats, paged]) => {
        if (cancelled) return;
        setAnalytics(stats);
        setSummarySubs(paged.items);
        setServerArchivedFields(paged.archivedFields ?? []);
      })
      .catch((err) => {
        if (!cancelled) toast.error(err instanceof Error ? err.message : '统计数据加载失败');
      })
      .finally(() => {
        if (!cancelled) setSummaryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [formId, range, revision]);

  // Fetch paginated submissions for table view
  useEffect(() => {
    if (!formId) return;
    let cancelled = false;
    setTableLoading(true);
    setSelectedIds(new Set());
    void api
      .listSubmissionsPaged(formId, {
        page,
        pageSize: PAGE_SIZE,
        q: debouncedSearch || undefined,
        status: statusFilter,
      })
      .then((res) => {
        if (cancelled) return;
        setPagedItems(res.items);
        setPagedTotal(res.total);
        setServerArchivedFields(res.archivedFields ?? []);
        const maxPage = Math.max(1, Math.ceil(res.total / PAGE_SIZE));
        if (page > maxPage) setPage(maxPage);
      })
      .catch((err) => {
        if (!cancelled) toast.error(err instanceof Error ? err.message : '答卷加载失败');
      })
      .finally(() => {
        if (!cancelled) setTableLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [formId, page, debouncedSearch, statusFilter, revision]);

  // Decrypt all loaded encrypted submissions when privateKey changes
  const allLoadedSubs = useMemo(() => {
    const map = new Map<string, SubmissionRecord>();
    for (const s of summarySubs) map.set(s.id, s);
    for (const s of pagedItems) map.set(s.id, s);
    return [...map.values()];
  }, [summarySubs, pagedItems]);

  useEffect(() => {
    if (!privateKey) {
      setDecryptedMap({});
      setDecryptFailedIds(new Set());
      return;
    }
    let cancelled = false;
    void (async () => {
      const next: Record<string, Record<string, unknown>> = {};
      const failed = new Set<string>();
      for (const s of allLoadedSubs) {
        if (cancelled) return;
        if (!s.isEncrypted) continue;
        try {
          next[s.id] = await decryptSubmissionPayload(s.data as EncryptedEnvelope, privateKey);
        } catch {
          failed.add(s.id);
        }
      }
      if (!cancelled) {
        setDecryptedMap(next);
        setDecryptFailedIds(failed);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [privateKey, allLoadedSubs]);

  const summaryRows = useMemo(
    () =>
      summarySubs.map((sub) =>
        sub.isEncrypted ? (decryptedMap[sub.id] ?? null) : (sub.data as Record<string, unknown>)
      ),
    [summarySubs, decryptedMap]
  );

  const tableEntries = useMemo(
    () =>
      pagedItems.map((sub) => ({
        sub,
        data: sub.isEncrypted ? (decryptedMap[sub.id] ?? null) : (sub.data as Record<string, unknown>),
        decryptFailed: sub.isEncrypted && decryptFailedIds.has(sub.id),
      })),
    [pagedItems, decryptedMap, decryptFailedIds]
  );

  const selectedEntry = tableEntries.find(({ sub }) => sub.id === selectedId) ?? null;

  useEffect(() => {
    if (!selectedEntry) return;
    setDraftStatus(selectedEntry.sub.status ?? 'new');
    setDraftNotes(selectedEntry.sub.notes ?? '');
  }, [selectedEntry?.sub.id, selectedEntry?.sub.status, selectedEntry?.sub.notes]);

  const encryptedCount = useMemo(
    () => allLoadedSubs.filter((s) => s.isEncrypted).length,
    [allLoadedSubs]
  );
  const lockedSummaryCount = useMemo(
    () => allLoadedSubs.filter((s) => s.isEncrypted && !decryptedMap[s.id]).length,
    [allLoadedSubs, decryptedMap]
  );

  useEffect(() => {
    const container = analyticsRef.current;
    if (!container || view !== 'summary' || summaryLoading) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const funnelBars = container.querySelectorAll('.funnel-bar');
        if (funnelBars.length > 0) {
          gsap.fromTo(
            funnelBars,
            { scaleX: 0 },
            {
              scaleX: 1,
              transformOrigin: 'left center',
              stagger: 0.06,
              duration: 0.52,
              ease: 'expo.out',
              clearProps: 'transform',
            }
          );
        }
        const summaryBars = container.querySelectorAll('.summary-bar-fill');
        if (summaryBars.length > 0) {
          gsap.fromTo(
            summaryBars,
            { scaleX: 0 },
            {
              scaleX: 1,
              transformOrigin: 'left center',
              stagger: 0.03,
              duration: 0.48,
              ease: 'expo.out',
              clearProps: 'transform',
            }
          );
        }
      }, container);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, [analytics, view, summarySubs.length, summaryLoading]);

  const answerableFields = useMemo(
    () => (form ? form.pages.flatMap((p) => p.fields).filter((f) => !STRUCTURE_TYPES.has(f.type)) : []),
    [form]
  );

  const mergedArchivedFields = useMemo<ArchivedFieldRef[]>(() => {
    const activeIds = new Set(answerableFields.map((f) => f.id));
    const map = new Map<string, ArchivedFieldRef>();
    for (const ref of [...(form?.archivedFields ?? []), ...serverArchivedFields]) {
      if (!activeIds.has(ref.id) && !STRUCTURE_TYPES.has(ref.type)) {
        map.set(ref.id, ref);
      }
    }
    return [...map.values()];
  }, [answerableFields, form?.archivedFields, serverArchivedFields]);

  const visibleTableFields = useMemo(
    () => answerableFields.filter((f) => !hiddenColumnIds.has(f.id)),
    [answerableFields, hiddenColumnIds]
  );

  const exportCsv = useCallback(
    async (scope: 'filtered' | 'all') => {
      if (!form || exportingCsv) return;
      setExportingCsv(true);
      try {
        const allItems: SubmissionRecord[] = [];
        let cursor = 1;
        let total = 0;
        let latestArchived: ArchivedFieldRef[] = [...mergedArchivedFields];
        do {
          const res = await api.listSubmissionsPaged(form.id, {
            page: cursor,
            pageSize: 200,
            ...(scope === 'filtered'
              ? { q: debouncedSearch || undefined, status: statusFilter }
              : {}),
          });
          allItems.push(...res.items);
          total = res.total;
          if (res.archivedFields?.length) {
            const activeIds = new Set(answerableFields.map((f) => f.id));
            const map = new Map(latestArchived.map((r) => [r.id, r]));
            for (const r of res.archivedFields) {
              if (!activeIds.has(r.id) && !STRUCTURE_TYPES.has(r.type)) map.set(r.id, r);
            }
            latestArchived = [...map.values()];
          }
          cursor++;
        } while (allItems.length < total && cursor <= 50);

        const resolvedData: Array<Record<string, unknown> | null> = [];
        for (const sub of allItems) {
          if (!sub.isEncrypted) {
            resolvedData.push(sub.data as Record<string, unknown>);
          } else if (decryptedMap[sub.id]) {
            resolvedData.push(decryptedMap[sub.id]);
          } else if (privateKey) {
            try {
              resolvedData.push(await decryptSubmissionPayload(sub.data as EncryptedEnvelope, privateKey));
            } catch {
              resolvedData.push(null);
            }
          } else {
            resolvedData.push(null);
          }
        }

        const headers = [
          'SubmissionID',
          'ReceiptCode',
          'Status',
          'CreatedAt',
          'Duration',
          'PaymentStatus',
          'Notes',
          ...answerableFields.map((f) => f.label),
          ...latestArchived.map((f) => `${f.label} (已删字段)`),
        ];

        const lines = [
          headers,
          ...allItems.map((sub, i) => {
            const data = resolvedData[i];
            const st = statusMeta[sub.status ?? 'new']?.label ?? '新提交';
            const lockedLabel = sub.isEncrypted && privateKey ? '[私钥不匹配]' : '[已加密]';
            return [
              sub.id,
              sub.receiptCode ?? '',
              st,
              sub.createdAt,
              formatDuration(sub.meta.durationMs),
              paymentLabels[sub.paymentStatus] ?? sub.paymentStatus,
              sub.notes ?? '',
              ...answerableFields.map((f) => (data ? formatAnswer(f, data[f.id]) : lockedLabel)),
              ...latestArchived.map((f) => (data ? formatAnswer(f, data[f.id]) : lockedLabel)),
            ];
          }),
        ].map((cells) => cells.map((cell) => sanitizeCsvCell(String(cell ?? ''))).join(','));

        const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${form.id}-${scope === 'filtered' ? 'filtered' : 'all'}-submissions.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(`已导出 ${allItems.length} 条答卷 CSV`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'CSV 导出失败');
      } finally {
        setExportingCsv(false);
      }
    },
    [form, exportingCsv, mergedArchivedFields, debouncedSearch, statusFilter, answerableFields, decryptedMap, privateKey]
  );

  if (!form) return null;

  const choiceAndRatingFields = answerableFields.filter((f) =>
    ['radio', 'checkbox', 'select', 'rating'].includes(f.type)
  );
  const npsFields = answerableFields.filter((f) => f.type === 'nps');
  const totalPages = Math.max(1, Math.ceil(pagedTotal / PAGE_SIZE));
  const allOnPageSelected =
    pagedItems.length > 0 && pagedItems.every((item) => selectedIds.has(item.id));
  const frictionStats = [...(analytics?.fieldStats ?? [])]
    .filter((f) => f.errorCount > 0 || f.avgDurationMs > 0)
    .sort((a, b) => b.errorCount - a.errorCount || b.avgDurationMs - a.avgDurationMs)
    .slice(0, 8);
  const warnInsights = (analytics?.insights ?? []).filter((ins) => ins.severity === 'warn');
  const totalDevices = (analytics?.devices ?? []).reduce((sum, d) => sum + d.count, 0);

  const handleImportKeyFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    e.target.value = '';
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as { privateKeyJwk?: JsonWebKey };
        if (!parsed.privateKeyJwk) throw new Error('无效密钥文件');
        cachePrivateKey(form.id, parsed.privateKeyJwk);
        toast.success('恢复私钥已载入，正在本地解密');
      } catch {
        toast.error('密钥文件格式无效');
      }
    };
    reader.readAsText(file);
  };

  const handleRunAiInsights = async () => {
    if (aiLoading) return;
    setAiLoading(true);
    try {
      const result = await api.summarizeSubmissions(form.id);
      setAiInsights(result);
      toast.success(`已完成 ${result.analyzedCount} 份答卷洞察分析`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'AI 洞察生成失败');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveReview = async () => {
    if (!selectedEntry || savingReview) return;
    setSavingReview(true);
    try {
      const updated = await api.updateSubmission(form.id, selectedEntry.sub.id, {
        status: draftStatus,
        notes: draftNotes,
      });
      setPagedItems((prev) =>
        prev.map((item) =>
          item.id === updated.id ? { ...item, status: updated.status, notes: updated.notes } : item
        )
      );
      toast.success('审核状态与备注已保存');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存审核失败');
    } finally {
      setSavingReview(false);
    }
  };

  const handleDsarExport = async () => {
    const q = dsarQuery.trim();
    if (!q) return;
    try {
      const res = await api.dsarExport(form.id, q);
      setDsarMsg(`已导出 ${res.count} 条`);
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dsar-${q}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`DSAR 导出完成 · 共 ${res.count} 条记录`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'DSAR 导出失败');
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmState || actionBusy) return;
    setActionBusy(true);
    try {
      if (confirmState.type === 'single') {
        await api.deleteSubmission(form.id, confirmState.id);
        setSelectedId((curr) => (curr === confirmState.id ? null : curr));
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(confirmState.id);
          return next;
        });
        setRevision((r) => r + 1);
        toast.success('已删除答卷');
      } else if (confirmState.type === 'bulk') {
        const res = await api.bulkDeleteSubmissions(form.id, confirmState.ids);
        if (selectedId && confirmState.ids.includes(selectedId)) setSelectedId(null);
        setSelectedIds(new Set());
        setRevision((r) => r + 1);
        toast.success(`已批量删除 ${res.deletedCount} 份答卷`);
      } else if (devMode) {
        const res = await api.dsarForget(form.id, confirmState.query);
        setDsarMsg(`已删除 ${res.deletedCount} 条`);
        setRevision((r) => r + 1);
        toast.success(`DSAR 硬删除完成 · ${res.deletedCount} 条`);
      }
      setConfirmState(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败，请重试');
    } finally {
      setActionBusy(false);
    }
  };

  const toggleRowSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllOnPage = () => {
    if (allOnPageSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(pagedItems.map((item) => item.id)));
    }
  };

  const toggleColumn = (fieldId: string) => {
    setHiddenColumnIds((prev) => {
      const next = new Set(prev);
      if (next.has(fieldId)) next.delete(fieldId);
      else next.add(fieldId);
      return next;
    });
  };

  const openSubmission = (id: string, row: HTMLElement) => {
    rowTriggerRef.current = row.querySelector('button[aria-haspopup="dialog"]');
    setSelectedId(id);
  };

  const reviewDirty =
    selectedEntry !== null &&
    (draftStatus !== (selectedEntry.sub.status ?? 'new') ||
      draftNotes !== (selectedEntry.sub.notes ?? ''));

  return (
    <div className="tp-stage-bg min-w-0 flex-1 overflow-y-auto p-4 pb-24 sm:p-6 md:p-8">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Top bar: View switcher + range / AI insights */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="答卷视图"
            className="tp-glass inline-flex w-full max-w-60 rounded-xl border border-[#BFD3EE]/80 p-1"
          >
            {(
              [
                ['summary', '汇总统计'],
                ['responses', '答卷明细'],
              ] as const
            ).map(([id, name]) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setView(id)}
                  className={`relative min-h-11 flex-1 rounded-lg px-2 text-xs font-medium transition-colors sm:min-h-8 ${
                    active ? 'text-white' : 'text-[#475569] hover:text-[#121A2B]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="analytics-view-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-lg bg-gradient-to-b from-[#1E293B] to-[#0F172A] shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{name}</span>
                </button>
              );
            })}
          </div>

          {view === 'summary' && (
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="统计时间范围"
                className="tp-glass inline-flex rounded-xl border border-[#BFD3EE]/80 p-1"
              >
                {rangeOptions.map((opt) => {
                  const active = range === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setRange(opt.id)}
                      className={`min-h-11 rounded-lg px-3 text-xs font-medium transition-colors sm:min-h-7 ${
                        active ? 'bg-[#121A2B] text-white shadow-2xs' : 'text-[#475569] hover:text-[#121A2B]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleRunAiInsights()}
                className="tp-btn-ice inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium disabled:opacity-55 sm:min-h-9"
              >
                {aiLoading ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                {aiLoading ? '分析中…' : 'AI 答卷洞察'}
              </button>
            </div>
          )}
        </div>

        {/* E2EE Status / Key Import / Mismatch Banner */}
        {(devMode || encryptedCount > 0) && (lockedSummaryCount > 0 || decryptFailedIds.size > 0) && (
          <div
            className={`tp-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
              decryptFailedIds.size > 0
                ? 'border-[#FECACA] bg-[#FEF2F2]/80'
                : 'border-[#BFD3EE]/80'
            }`}
          >
            <div role="status" className="flex items-center gap-2 text-xs font-medium text-[#121A2B]">
              {decryptFailedIds.size > 0 ? (
                <>
                  <AlertTriangle aria-hidden="true" className="size-4 shrink-0 text-[#DC2626]" />
                  <span className="text-[#991B1B]">私钥不匹配（{decryptFailedIds.size} 份）</span>
                </>
              ) : (
                <>
                  <Lock aria-hidden="true" className="size-4 shrink-0 text-[#2563EB]" />
                  <span className="text-[#475569]">{lockedSummaryCount} 份加密答卷</span>
                </>
              )}
            </div>
            <label className="tp-btn-ice inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium focus-within:ring-2 focus-within:ring-[#3B82F6]/40 sm:min-h-9">
              <KeyRound aria-hidden="true" className="size-3.5" />
              {privateKey ? '更换私钥' : '导入私钥'}
              <input type="file" accept=".json" className="sr-only" onChange={handleImportKeyFile} />
            </label>
          </div>
        )}

        {/* SUMMARY VIEW */}
        {view === 'summary' && (
          <div ref={analyticsRef} className="space-y-5">
            {/* AI Insights Card */}
            {aiInsights && (
              <SpecularSurface className="tp-ceramic-card rounded-2xl border border-[#93C5FD]/85 bg-gradient-to-br from-white/95 via-[#F5F9FF]/95 to-[#EFF6FF]/90 p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="size-4 text-[#2563EB]" />
                    <h2 className="text-sm font-semibold text-[#121A2B]">AI 答卷洞察</h2>
                    <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-medium tabular-nums text-[#1D4ED8]">
                      已分析 {aiInsights.analyzedCount} 份
                    </span>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${
                      aiInsights.engine === 'antigravity'
                        ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                        : aiInsights.engine === 'deterministic-fallback'
                          ? 'border-[#FCD34D] bg-[#FFFBEB] text-[#B45309]'
                          : 'border-[#CBD5E1] bg-white text-[#64748B]'
                    }`}
                  >
                    {aiInsights.engine === 'antigravity'
                      ? `AI 助手${aiInsights.model ? ` · ${aiInsights.model.replace(/-low$/i, '')}` : ''}`
                      : aiInsights.engine === 'deterministic-fallback'
                        ? '本地统计 · 容灾'
                        : '本地统计'}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[#121A2B]">{aiInsights.summary}</p>

                {aiInsights.highlights.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {aiInsights.highlights.map((item, idx) => (
                      <span
                        key={idx}
                        className="rounded-xl border border-[#BFD3EE]/75 bg-white/90 px-2.5 py-1 text-xs text-[#334155]"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                )}

                {aiInsights.themes.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    {aiInsights.themes.map((theme, idx) => {
                      const sm = sentimentMeta[theme.sentiment] ?? sentimentMeta.neutral;
                      return (
                        <div
                          key={idx}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#BFD3EE]/75 bg-white px-2.5 py-1 text-xs"
                        >
                          <span className="font-medium text-[#121A2B]">{theme.topic}</span>
                          <span className="font-mono text-[11px] tabular-nums text-[#64748B]">{theme.count}</span>
                          <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${sm.cls}`}>
                            {sm.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {aiInsights.anomalies.length > 0 && (
                  <div className="mt-3.5 space-y-1.5">
                    {aiInsights.anomalies.map((anomaly, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/85 px-3 py-2 text-xs text-[#92400E]"
                      >
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-[#D97706]" />
                        <span>{anomaly}</span>
                      </div>
                    ))}
                  </div>
                )}
              </SpecularSurface>
            )}

            {summaryLoading && !analytics ? (
              <SummarySkeleton />
            ) : (
              analytics && (
                <div className="space-y-4">
                  {/* KPI Cards */}
                  <div
                    className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${
                      analytics.revenueTotal && analytics.revenueTotal > 0 ? 'lg:grid-cols-6' : 'lg:grid-cols-5'
                    }`}
                  >
                    <SpecularSurface className="tp-ceramic-card rounded-2xl p-4">
                      <div className="text-[11px] font-medium text-[#64748B]">访问量</div>
                      <div className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-[#121A2B]">
                        <SmoothNumber value={analytics.views} />
                      </div>
                    </SpecularSurface>
                    <SpecularSurface className="tp-ceramic-card rounded-2xl p-4">
                      <div className="text-[11px] font-medium text-[#64748B]">开始填写</div>
                      <div className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-[#121A2B]">
                        <SmoothNumber value={analytics.starts} />
                      </div>
                    </SpecularSurface>
                    <SpecularSurface className="tp-ceramic-card rounded-2xl p-4">
                      <div className="text-[11px] font-medium text-[#64748B]">提交数</div>
                      <div className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-[#121A2B]">
                        <SmoothNumber value={analytics.completions} />
                      </div>
                    </SpecularSurface>
                    <SpecularSurface className="tp-ceramic-card rounded-2xl p-4">
                      <div className="text-[11px] font-medium text-[#64748B]">完成率</div>
                      <div className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-[#121A2B]">
                        <SmoothNumber value={analytics.completionRate} suffix="%" />
                      </div>
                    </SpecularSurface>
                    <SpecularSurface className="tp-ceramic-card rounded-2xl p-4">
                      <div className="text-[11px] font-medium text-[#64748B]">平均耗时</div>
                      <div className="mt-1.5 text-xl font-bold tracking-tight tabular-nums text-[#121A2B] sm:text-2xl">
                        {formatDuration(analytics.avgDurationMs)}
                      </div>
                    </SpecularSurface>
                    {analytics.revenueTotal != null && analytics.revenueTotal > 0 && (
                      <SpecularSurface className="tp-ceramic-card rounded-2xl p-4">
                        <div className="text-[11px] font-medium text-[#64748B]">收款总额</div>
                        <div className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-[#059669]">
                          {numberFormat.format(analytics.revenueTotal)}
                        </div>
                      </SpecularSurface>
                    )}
                  </div>

                  {/* Daily Trend */}
                  {analytics.dailyTrend && analytics.dailyTrend.length > 0 && (
                    <DailyTrendChart data={analytics.dailyTrend} />
                  )}

                  {/* Funnel + Health Insights */}
                  <div className="grid items-start gap-4 lg:grid-cols-12">
                    <div
                      className={`tp-ceramic-card rounded-2xl p-5 ${
                        warnInsights.length > 0 ? 'lg:col-span-8' : 'lg:col-span-12'
                      }`}
                    >
                      <div className="mb-3.5 text-xs font-semibold text-[#121A2B]">步骤转化漏斗</div>
                      <div className="space-y-3.5">
                        {analytics.stepFunnel.map((step, i) => {
                          const max = Math.max(1, ...analytics.stepFunnel.map((s) => s.views));
                          const pct = Math.min(100, Math.round((step.views / max) * 100));
                          return (
                            <div key={step.pageId} className="text-xs">
                              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 font-medium text-[#121A2B]">
                                  <span>
                                    {String(i + 1).padStart(2, '0')} · {step.pageTitle}
                                  </span>
                                  {step.skippedByLogic && (
                                    <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-medium text-[#1D4ED8]">
                                      含条件跳页
                                    </span>
                                  )}
                                </span>
                                <span className="shrink-0 font-mono tabular-nums text-[#64748B]">
                                  {step.views} 人
                                  {!step.skippedByLogic && step.dropOffRate > 0 && (
                                    <span className={step.dropOffRate >= 30 ? ' text-[#B45309]' : ''}>
                                      {' '}· 流失 {step.dropOffRate}%
                                    </span>
                                  )}
                                </span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-[#E2ECF9]">
                                <div
                                  className={`funnel-bar h-full rounded-full ${
                                    step.skippedByLogic
                                      ? 'bg-gradient-to-r from-[#64748B]/70 to-[#93C5FD]'
                                      : 'bg-gradient-to-r from-[#2563EB] to-[#60A5FA]'
                                  }`}
                                  style={{ width: `${pct}%`, transformOrigin: 'left center' }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {warnInsights.length > 0 && (
                      <div className="tp-ceramic-card rounded-2xl p-5 lg:col-span-4">
                        <div className="mb-3.5 text-xs font-semibold text-[#121A2B]">表单健康洞察</div>
                        <div className="space-y-2.5">
                          {warnInsights.map((ins, i) => (
                            <div
                              key={i}
                              className="flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/85 p-3 text-xs text-[#92400E]"
                            >
                              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                              <span className="leading-relaxed">{ins.message}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Mode Funnel */}
                  {analytics.cardFunnel && analytics.cardFunnel.length > 0 && (
                    <div className="tp-ceramic-card rounded-2xl p-5">
                      <div className="mb-3.5 text-xs font-semibold text-[#121A2B]">卡片逐题漏斗</div>
                      <div className="space-y-3">
                        {analytics.cardFunnel.map((item, idx) => {
                          const max = Math.max(1, ...analytics.cardFunnel!.map((c) => c.views));
                          const pct = Math.min(100, Math.round((item.views / max) * 100));
                          return (
                            <div key={item.fieldId} className="text-xs">
                              <div className="mb-1 flex justify-between gap-2">
                                <span className="truncate font-medium text-[#121A2B]">
                                  Q{idx + 1} · {item.label}
                                </span>
                                <span className="shrink-0 font-mono tabular-nums text-[#64748B]">
                                  {item.views} 人{item.dropOffRate > 0 ? ` · 流失 ${item.dropOffRate}%` : ''}
                                </span>
                              </div>
                              <div className="h-1.5 overflow-hidden rounded-full bg-[#E2ECF9]">
                                <div
                                  className="funnel-bar h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA]"
                                  style={{ width: `${pct}%`, transformOrigin: 'left center' }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Sources (UTM) + Devices + Field Friction */}
                  <div className="grid gap-4 lg:grid-cols-3">
                    <div className="tp-ceramic-card rounded-2xl p-5">
                      <div className="mb-3 text-xs font-semibold text-[#121A2B]">来源</div>
                      {analytics.sources && analytics.sources.length > 0 ? (
                        <ul className="space-y-2.5 text-xs">
                          {analytics.sources.slice(0, 6).map((src) => {
                            const max = Math.max(1, ...analytics.sources!.map((s) => Math.max(s.views, s.completions)));
                            const pct = Math.round((Math.max(src.views, src.completions) / max) * 100);
                            const label = src.source === 'direct' ? '直接访问' : src.source;
                            return (
                              <li key={src.source} className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate font-medium text-[#121A2B]">{label}</span>
                                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#64748B]">
                                    {src.views} 访 / {src.completions} 交
                                  </span>
                                </div>
                                <div className="h-1.5 overflow-hidden rounded-full bg-[#E2ECF9]">
                                  <div
                                    className="summary-bar-fill h-full rounded-full bg-[#2563EB]"
                                    style={{ width: `${pct}%`, transformOrigin: 'left center' }}
                                  />
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="py-4 text-xs text-[#64748B]">暂无数据</p>
                      )}
                    </div>

                    <div className="tp-ceramic-card rounded-2xl p-5">
                      <div className="mb-3 text-xs font-semibold text-[#121A2B]">设备分布</div>
                      {totalDevices > 0 && analytics.devices ? (
                        <ul className="space-y-3 text-xs">
                          {analytics.devices.map((item) => {
                            const dm = deviceMeta[item.device] ?? deviceMeta.desktop;
                            const Icon = dm.icon;
                            const pct = totalDevices ? (item.count / totalDevices) * 100 : 0;
                            return (
                              <li key={item.device} className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 font-medium text-[#121A2B]">
                                    <Icon className="size-3.5 text-[#2563EB]" />
                                    {dm.label}
                                  </span>
                                  <span className="font-mono text-[11px] tabular-nums text-[#64748B]">
                                    {item.count} ({percentFormat.format(pct)}%)
                                  </span>
                                </div>
                                <div className="h-1.5 overflow-hidden rounded-full bg-[#E2ECF9]">
                                  <div
                                    className="summary-bar-fill h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA]"
                                    style={{ width: `${pct}%`, transformOrigin: 'left center' }}
                                  />
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="py-4 text-xs text-[#64748B]">暂无数据</p>
                      )}
                    </div>

                    <div className="tp-ceramic-card rounded-2xl p-5">
                      <div className="mb-3 text-xs font-semibold text-[#121A2B]">字段阻力榜</div>
                      {frictionStats.length > 0 ? (
                        <ul className="divide-y divide-[#BFD3EE]/45 text-xs">
                          {frictionStats.map((fs) => (
                            <li key={fs.fieldId} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                              <span className="min-w-0 truncate font-medium text-[#121A2B]">{fs.label}</span>
                              <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                                <span className="font-mono text-[11px] text-[#64748B]">
                                  {formatDuration(fs.avgDurationMs)}
                                </span>
                                {fs.errorCount > 0 && (
                                  <span className="rounded-full border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#DC2626]">
                                    {fs.errorCount} 错
                                  </span>
                                )}
                              </div>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="py-4 text-xs text-[#64748B]">暂无数据</p>
                      )}
                    </div>
                  </div>

                  {/* Numeric Summary Cards */}
                  {analytics.numericStats && analytics.numericStats.length > 0 && (
                    <section aria-label="数值汇总" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {analytics.numericStats.map((stat) => (
                        <article key={stat.fieldId} className="tp-ceramic-card rounded-2xl p-4">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="truncate text-xs font-semibold text-[#121A2B]">{stat.label}</h3>
                            <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#64748B]">
                              {stat.count} 条
                            </span>
                          </div>
                          <dl className="mt-3 grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                            <div className="rounded-xl bg-[#F5F9FF] px-2.5 py-2">
                              <dt className="text-[10px] text-[#64748B]">总和</dt>
                              <dd className="mt-0.5 font-semibold text-[#121A2B]">{numberFormat.format(stat.sum)}</dd>
                            </div>
                            <div className="rounded-xl bg-[#F5F9FF] px-2.5 py-2">
                              <dt className="text-[10px] text-[#64748B]">均值</dt>
                              <dd className="mt-0.5 font-semibold text-[#2563EB]">{numberFormat.format(stat.avg)}</dd>
                            </div>
                            <div className="rounded-xl bg-[#F8FAFC] px-2.5 py-1.5">
                              <dt className="text-[10px] text-[#64748B]">最小</dt>
                              <dd className="font-medium text-[#334155]">{numberFormat.format(stat.min)}</dd>
                            </div>
                            <div className="rounded-xl bg-[#F8FAFC] px-2.5 py-1.5">
                              <dt className="text-[10px] text-[#64748B]">最大</dt>
                              <dd className="font-medium text-[#334155]">{numberFormat.format(stat.max)}</dd>
                            </div>
                          </dl>
                        </article>
                      ))}
                    </section>
                  )}
                </div>
              )
            )}

            {/* NPS + Choice & Rating Cards */}
            {(npsFields.length > 0 || choiceAndRatingFields.length > 0) && !summaryLoading && (
              <section aria-label="题目统计" className="grid gap-4 md:grid-cols-2">
                {npsFields.map((field) => (
                  <NpsSummaryCard key={field.id} field={field} rows={summaryRows} />
                ))}
                {choiceAndRatingFields.map((field) => (
                  <FieldSummaryCard key={field.id} field={field} rows={summaryRows} />
                ))}
              </section>
            )}
          </div>
        )}

        {/* RESPONSES TABLE VIEW */}
        {view === 'responses' && (
          <>
            <section className="tp-ceramic-card overflow-hidden rounded-2xl">
              <div className="space-y-2.5 border-b border-[#BFD3EE]/70 bg-white/60 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative min-w-44 flex-1 sm:max-w-80">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]"
                    />
                    <input
                      ref={searchRef}
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      aria-label="搜索答卷"
                      placeholder="搜索答卷…"
                      className={`${frostedInputClass} pl-9`}
                    />
                  </div>
                  <span
                    role="status"
                    className="mr-auto shrink-0 rounded-full border border-[#BFD3EE]/70 bg-[#EFF6FF]/75 px-2.5 py-0.5 text-xs font-medium tabular-nums text-[#2563EB]"
                  >
                    共 {pagedTotal} 份
                  </span>

                  {/* Column Visibility Popover */}
                  {answerableFields.length > 0 && (
                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger asChild>
                        <button type="button" className={frostedButtonClass}>
                          <Columns3 aria-hidden="true" className="size-3.5 text-[#475569]" />
                          列 ({visibleTableFields.length}/{answerableFields.length})
                        </button>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content
                          align="end"
                          sideOffset={5}
                          className="tp-glass-heavy z-40 max-h-72 w-56 overflow-y-auto rounded-xl border p-1.5 text-xs"
                        >
                          <div className="mb-1 flex items-center justify-between border-b border-[#BFD3EE]/50 px-2 py-1">
                            <span className="font-medium text-[#475569]">显示列</span>
                            {hiddenColumnIds.size > 0 && (
                              <button
                                type="button"
                                onClick={() => setHiddenColumnIds(new Set())}
                                className="text-[11px] font-medium text-[#2563EB] hover:underline"
                              >
                                全选
                              </button>
                            )}
                          </div>
                          {answerableFields.map((f) => {
                            const shown = !hiddenColumnIds.has(f.id);
                            return (
                              <DropdownMenu.Item
                                key={f.id}
                                onSelect={(event) => {
                                  event.preventDefault();
                                  toggleColumn(f.id);
                                }}
                                className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-[#121A2B] outline-none transition-colors data-[highlighted]:bg-[#E5EFFB]/85 sm:min-h-7"
                              >
                                <Check className={`size-3.5 shrink-0 text-[#2563EB] ${shown ? 'opacity-100' : 'opacity-0'}`} />
                                <span className="truncate">{f.label}</span>
                              </DropdownMenu.Item>
                            );
                          })}
                        </DropdownMenu.Content>
                      </DropdownMenu.Portal>
                    </DropdownMenu.Root>
                  )}

                  {/* Safe CSV Export Dropdown */}
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button type="button" disabled={exportingCsv} className={frostedButtonClass}>
                        {exportingCsv ? (
                          <Loader2 aria-hidden="true" className="size-3.5 animate-spin text-[#2563EB]" />
                        ) : (
                          <Download aria-hidden="true" className="size-3.5 text-[#2563EB]" />
                        )}
                        导出 CSV
                      </button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="end"
                        sideOffset={5}
                        className="tp-glass-heavy z-40 min-w-40 rounded-xl border p-1 text-xs"
                      >
                        <DropdownMenu.Item
                          onSelect={() => void exportCsv('filtered')}
                          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-[#121A2B] outline-none transition-colors data-[highlighted]:bg-[#E5EFFB]/85 sm:min-h-8"
                        >
                          导出当前筛选 ({pagedTotal})
                        </DropdownMenu.Item>
                        <DropdownMenu.Item
                          onSelect={() => void exportCsv('all')}
                          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-[#121A2B] outline-none transition-colors data-[highlighted]:bg-[#E5EFFB]/85 sm:min-h-8"
                        >
                          导出全部答卷
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                </div>

                {/* Status Filter Pills + Bulk Delete Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto">
                    {statusFilterOptions.map((opt) => {
                      const active = statusFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setStatusFilter(opt.id);
                            setPage(1);
                          }}
                          className={`min-h-11 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors sm:min-h-7 ${
                            active
                              ? 'border-[#121A2B] bg-[#121A2B] text-white'
                              : 'border-[#BFD3EE]/75 bg-white/85 text-[#475569] hover:border-[#93C5FD] hover:text-[#121A2B]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {selectedIds.size > 0 && (
                    <div className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2]/90 px-2.5 py-1 text-xs">
                      <span className="font-medium tabular-nums text-[#991B1B]">
                        已选 {selectedIds.size} 份
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfirmState({ type: 'bulk', ids: [...selectedIds] })}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#DC2626] px-2.5 text-[11px] font-medium text-white transition-colors hover:bg-[#B91C1C] sm:min-h-6"
                      >
                        <Trash2 className="size-3" />
                        批量删除
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs" aria-label="答卷明细">
                  <thead className="bg-[#F5F9FF]/90 text-[#475569]">
                    <tr>
                      <th scope="col" className="w-10 px-3 py-2.5">
                        <input
                          type="checkbox"
                          aria-label="全选当前页"
                          checked={allOnPageSelected}
                          onChange={toggleAllOnPage}
                          disabled={pagedItems.length === 0 || tableLoading}
                          className="size-4 cursor-pointer rounded border-[#94A3B8] accent-[#2563EB]"
                        />
                      </th>
                      <th scope="col" className="px-3 py-2.5 font-medium whitespace-nowrap">提交时间</th>
                      <th scope="col" className="px-3 py-2.5 font-medium whitespace-nowrap">状态</th>
                      <th scope="col" className="px-3 py-2.5 font-medium whitespace-nowrap">回执码</th>
                      {visibleTableFields.map((f) => (
                        <th key={f.id} scope="col" className="min-w-28 px-3 py-2.5 font-medium whitespace-nowrap">
                          {f.label}
                        </th>
                      ))}
                      <th scope="col" className="w-8"><span className="sr-only">详情</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#BFD3EE]/55">
                    {tableLoading ? (
                      Array.from({ length: 5 }, (_, i) => (
                        <tr key={`skeleton-${i}`}>
                          <td colSpan={visibleTableFields.length + 5} className="px-4 py-3">
                            <div className="tp-shimmer h-5 w-full rounded-lg" />
                          </td>
                        </tr>
                      ))
                    ) : tableEntries.length === 0 ? (
                      <tr>
                        <td
                          colSpan={visibleTableFields.length + 5}
                          className="px-4 py-12 text-center text-[#64748B]"
                        >
                          {debouncedSearch || statusFilter !== 'all' ? '未找到匹配答卷' : '暂无答卷'}
                        </td>
                      </tr>
                    ) : (
                      tableEntries.map(({ sub, data, decryptFailed }) => {
                        const checked = selectedIds.has(sub.id);
                        const sm = statusMeta[sub.status ?? 'new'] ?? statusMeta.new;
                        return (
                          <tr
                            key={sub.id}
                            onClick={(event) => openSubmission(sub.id, event.currentTarget)}
                            className={`cursor-pointer transition-colors hover:bg-[#EFF6FF]/60 focus-within:bg-[#EFF6FF]/80 ${
                              checked ? 'bg-[#EFF6FF]/75' : ''
                            }`}
                          >
                            <td
                              className="px-3 py-1"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                aria-label={`选择答卷 ${sub.id}`}
                                checked={checked}
                                onChange={() => toggleRowSelected(sub.id)}
                                className="size-4 cursor-pointer rounded border-[#94A3B8] accent-[#2563EB]"
                              />
                            </td>
                            <td className="px-3 py-1">
                              <button
                                type="button"
                                aria-haspopup="dialog"
                                aria-label={`查看答卷 ${sub.id}`}
                                className="min-h-11 whitespace-nowrap rounded font-mono text-[11px] tabular-nums text-[#475569] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                              >
                                {formatDate(sub.createdAt)}
                              </button>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${sm.cls}`}>
                                {sm.label}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-mono text-[11px] text-[#475569] whitespace-nowrap">
                              {sub.receiptCode || '—'}
                            </td>
                            {data ? (
                              visibleTableFields.map((f) => (
                                <td key={f.id} className="px-3 py-2.5 text-[#121A2B]">
                                  <TableCellValue field={f} value={data[f.id]} />
                                </td>
                              ))
                            ) : (
                              visibleTableFields.length > 0 && (
                                <td colSpan={visibleTableFields.length} className="px-3 py-2.5">
                                  {decryptFailed ? (
                                    <span className="inline-flex items-center gap-1.5 font-medium text-[#DC2626]">
                                      <AlertTriangle aria-hidden="true" className="size-3.5" />
                                      私钥不匹配
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 text-[#475569]">
                                      <Lock aria-hidden="true" className="size-3 text-[#2563EB]" />
                                      已加密
                                    </span>
                                  )}
                                </td>
                              )
                            )}
                            <td className="px-3 py-2.5 text-right text-[#64748B]">
                              <ChevronRight aria-hidden="true" className="ml-auto size-4" />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#BFD3EE]/60 bg-white/55 px-4 py-2.5 text-xs text-[#475569]">
                <span className="tabular-nums">
                  第 {page} / {totalPages} 页 · 共 {pagedTotal} 份
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1 || tableLoading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className={frostedButtonClass}
                  >
                    <ChevronLeft className="size-3.5" />
                    上一页
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages || tableLoading}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className={frostedButtonClass}
                  >
                    下一页
                    <ChevronRight className="size-3.5" />
                  </button>
                </div>
              </div>
            </section>

            {/* DSAR Section */}
            {devMode && (
            <section className="tp-glass flex flex-wrap items-center gap-3 rounded-2xl border border-[#BFD3EE]/80 px-4 py-3.5">
              <h2 className="flex items-center gap-2 text-xs font-semibold text-[#121A2B]">
                <ShieldCheck aria-hidden="true" className="size-4 text-[#2563EB]" />
                数据主体权利（DSAR）
              </h2>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleDsarExport();
                }}
                className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:justify-end"
              >
                <input
                  type="search"
                  value={dsarQuery}
                  onChange={(e) => setDsarQuery(e.target.value)}
                  aria-label="填写者邮箱或提交 ID"
                  placeholder="邮箱或提交 ID"
                  className={`${frostedInputClass} min-w-40 flex-1 sm:max-w-60`}
                />
                <button type="submit" disabled={!dsarQuery.trim()} className={frostedButtonClass}>
                  导出数据
                </button>
                <button
                  type="button"
                  disabled={!dsarQuery.trim()}
                  onClick={() => setConfirmState({ type: 'dsar', query: dsarQuery.trim() })}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#FCA5A5]/80 bg-white/85 px-3 text-xs font-medium text-[#DC2626] transition-[border-color,background-color,transform] hover:border-[#DC2626] hover:bg-[#FEF2F2] active:scale-[0.97] disabled:opacity-40 sm:min-h-9"
                >
                  硬删除
                </button>
              </form>
              {dsarMsg && (
                <p role="status" className="w-full text-xs text-[#475569]">
                  {dsarMsg}
                </p>
              )}
            </section>
            )}
          </>
        )}

        {/* Submission Detail Drawer */}
        <StudioSheet
          open={Boolean(selectedEntry)}
          title="答卷详情"
          closeLabel="关闭答卷详情"
          onClose={() => setSelectedId(null)}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const trigger = rowTriggerRef.current;
            if (trigger?.isConnected) trigger.focus();
            else searchRef.current?.focus();
          }}
        >
          {selectedEntry && (
            <>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-[#BFD3EE]/70 bg-[#F5F9FF]/90 p-4">
                {[
                  ...(devMode ? ([['提交 ID', selectedEntry.sub.id]] as const) : []),
                  ['回执码', selectedEntry.sub.receiptCode || '—'],
                  ['提交时间', formatDate(selectedEntry.sub.createdAt)],
                  ['耗时', formatDuration(selectedEntry.sub.meta.durationMs)],
                  ...(devMode || selectedEntry.sub.paymentStatus !== 'none'
                    ? ([['支付状态', paymentLabels[selectedEntry.sub.paymentStatus] ?? selectedEntry.sub.paymentStatus]] as const)
                    : []),
                  ...(devMode
                    ? ([
                        ['同意政策版本', selectedEntry.sub.meta.policyVersion ?? '—'],
                        ['同意时间', formatDate(selectedEntry.sub.meta.consentTimestamp)],
                      ] as const)
                    : []),
                  ['来源 / 设备', [selectedEntry.sub.meta.utmSource || '直接', selectedEntry.sub.meta.deviceType ? deviceMeta[selectedEntry.sub.meta.deviceType]?.label : ''].filter(Boolean).join(' · ')],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-[11px] text-[#64748B]">{label}</dt>
                    <dd className="mt-0.5 break-all font-mono text-xs font-medium tabular-nums text-[#121A2B]">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              {/* Inline Review Status & Notes */}
              <div className="mt-4 space-y-2.5 rounded-2xl border border-[#BFD3EE]/75 bg-white/85 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#121A2B]">审核状态</span>
                  <div className="flex flex-wrap gap-1">
                    {(['new', 'pending', 'approved', 'rejected'] as const).map((st) => {
                      const sm = statusMeta[st];
                      const active = draftStatus === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setDraftStatus(st)}
                          className={`min-h-9 rounded-full border px-2.5 text-[11px] font-medium transition-colors sm:min-h-6 ${
                            active
                              ? `${sm.cls} ring-1 ring-current`
                              : 'border-[#BFD3EE]/70 bg-white text-[#64748B] hover:text-[#121A2B]'
                          }`}
                        >
                          {sm.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="备注…"
                  className="w-full resize-none rounded-xl border border-[#BFD3EE]/80 bg-white px-3 py-2 text-xs text-[#121A2B] placeholder:text-[#94A3B8] outline-none focus:border-[#3B82F6]"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!reviewDirty || savingReview}
                    onClick={() => void handleSaveReview()}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-medium sm:min-h-8 ${
                      reviewDirty ? 'tp-btn-ice' : 'cursor-default bg-[#EBF2FC] text-[#64748B]'
                    } disabled:opacity-55`}
                  >
                    <Save className="size-3" />
                    {savingReview ? '保存中…' : reviewDirty ? '保存审核' : '已保存'}
                  </button>
                </div>
              </div>

              {!selectedEntry.data && (
                <div
                  role="status"
                  className={`mt-4 flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                    selectedEntry.decryptFailed
                      ? 'border-[#FECACA] bg-[#FEF2F2] font-medium text-[#DC2626]'
                      : 'border-[#BFD3EE]/70 bg-[#F5F9FF] text-[#475569]'
                  }`}
                >
                  {selectedEntry.decryptFailed ? (
                    <>
                      <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
                      私钥不匹配
                    </>
                  ) : (
                    <>
                      <Lock aria-hidden="true" className="size-4 shrink-0 text-[#2563EB]" />
                      已加密，需导入私钥
                    </>
                  )}
                </div>
              )}

              <dl className="mt-3 divide-y divide-[#BFD3EE]/55">
                {answerableFields.map((f) => (
                  <div key={f.id} className="min-w-0 py-3">
                    <dt className="flex flex-wrap items-baseline gap-x-2 text-xs font-medium text-[#475569]">
                      <span className="min-w-0 break-words">{f.label}</span>
                      {f.type === 'hidden' && (
                        <span className="rounded-md border border-[#BFD3EE]/80 bg-[#EFF6FF]/70 px-1.5 py-0.5 text-[10px] text-[#2563EB]">
                          隐藏字段
                        </span>
                      )}
                    </dt>
                    <dd className="mt-1 text-sm text-[#121A2B]">
                      {selectedEntry.data ? (
                        <DetailAnswerValue
                          field={f}
                          value={selectedEntry.data[f.id]}
                          submissionId={selectedEntry.sub.id}
                        />
                      ) : (
                        <span className="text-[#94A3B8]">—</span>
                      )}
                    </dd>
                  </div>
                ))}

                {mergedArchivedFields.map((ref) => {
                  const val = selectedEntry.data?.[ref.id];
                  if (val === undefined && selectedEntry.data) return null;
                  return (
                    <div key={`arch-${ref.id}`} className="min-w-0 py-3">
                      <dt className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#64748B]">
                        <span className="min-w-0 break-words">{ref.label}</span>
                        <span className="rounded-full border border-[#CBD5E1] bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-medium text-[#475569]">
                          已删字段
                        </span>
                      </dt>
                      <dd className="mt-1 text-sm text-[#334155]">
                        {selectedEntry.data ? (
                          <DetailAnswerValue
                            field={ref}
                            value={val}
                            submissionId={selectedEntry.sub.id}
                          />
                        ) : (
                          <span className="text-[#94A3B8]">—</span>
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>

              <div className="mt-4 border-t border-[#BFD3EE]/60 pt-4">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() =>
                    setConfirmState({
                      type: 'single',
                      id: selectedEntry.sub.id,
                      label: selectedEntry.sub.receiptCode || selectedEntry.sub.id,
                    })
                  }
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#FCA5A5]/80 bg-white px-3 text-xs font-medium text-[#DC2626] transition-[border-color,background-color,transform] hover:border-[#DC2626] hover:bg-[#FEF2F2] active:scale-[0.97] disabled:opacity-40 sm:min-h-9"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  删除答卷
                </button>
              </div>
            </>
          )}
        </StudioSheet>

        {/* Mandatory Radix Confirmation Dialog (single / bulk / DSAR hard delete) */}
        <Dialog.Root
          open={Boolean(confirmState && (devMode || confirmState.type !== 'dsar'))}
          onOpenChange={(next) => {
            if (!next && !actionBusy) setConfirmState(null);
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#0F172A]/35 backdrop-blur-xs" />
            <Dialog.Content
              aria-describedby={undefined}
              className="tp-glass-heavy fixed top-1/2 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-sm -translate-1/2 rounded-2xl border border-[#BFD3EE]/85 p-5 text-[#121A2B] shadow-2xl focus:outline-none"
            >
              <Dialog.Title className="flex items-center gap-2 text-base font-semibold text-[#121A2B]">
                <AlertTriangle className="size-4 text-[#DC2626]" />
                {confirmState?.type === 'single'
                  ? '删除此份答卷？'
                  : confirmState?.type === 'bulk'
                    ? `删除 ${confirmState.ids.length} 份答卷？`
                    : '执行 DSAR 硬删除？'}
              </Dialog.Title>
              {(confirmState?.type === 'single' || confirmState?.type === 'dsar') && (
                <p className="mt-2 font-mono text-xs text-[#475569]">
                  {confirmState.type === 'single' ? confirmState.label : confirmState.query}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => setConfirmState(null)}
                  className="min-h-11 rounded-xl border border-[#BFD3EE]/80 bg-white px-3.5 text-xs font-medium text-[#475569] transition-colors hover:text-[#121A2B] sm:min-h-9"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleConfirmAction()}
                  className="min-h-11 rounded-xl bg-[#DC2626] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-50 sm:min-h-9"
                >
                  {actionBusy
                    ? '删除中…'
                    : confirmState?.type === 'dsar'
                      ? '确认硬删除'
                      : '确认删除'}
                </button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </div>
  );
}
