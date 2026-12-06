import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Download, FileText, Lock, PenTool, Save, Trash2 } from 'lucide-react';
import { api } from '../../core/api.ts';
import type { ArchivedFieldRef, FormField, SubmissionRecord, SubmissionStatus } from '../../shared/schema.ts';
import { StudioSheet } from '../studio/StudioSheet.tsx';
import {
  deviceMeta,
  formatAnswer,
  formatDate,
  formatDuration,
  isSignatureDataUrl,
  parseFileRefs,
  paymentLabels,
  statusMeta,
} from './submissionFormat.ts';

export interface SubmissionDetailEntry {
  sub: SubmissionRecord;
  data: Record<string, unknown> | null;
  decryptFailed: boolean;
}

function formatFileSize(bytes?: number): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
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

export function SubmissionDetailDrawer({
  formId,
  entry,
  answerableFields,
  archivedFields,
  devMode,
  actionBusy,
  onClose,
  onCloseAutoFocus,
  onReviewSaved,
  onRequestDelete,
}: {
  formId: string;
  entry: SubmissionDetailEntry | null;
  answerableFields: FormField[];
  archivedFields: ArchivedFieldRef[];
  devMode: boolean;
  actionBusy: boolean;
  onClose: () => void;
  onCloseAutoFocus?: (event: Event) => void;
  onReviewSaved: (updated: Pick<SubmissionRecord, 'id' | 'status' | 'notes'>) => void;
  onRequestDelete: (id: string, label: string) => void;
}) {
  const [draftStatus, setDraftStatus] = useState<SubmissionStatus>('new');
  const [draftNotes, setDraftNotes] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  useEffect(() => {
    if (!entry) return;
    setDraftStatus(entry.sub.status ?? 'new');
    setDraftNotes(entry.sub.notes ?? '');
  }, [entry?.sub.id, entry?.sub.status, entry?.sub.notes]);

  const reviewDirty =
    entry !== null &&
    (draftStatus !== (entry.sub.status ?? 'new') || draftNotes !== (entry.sub.notes ?? ''));

  const handleSaveReview = async () => {
    if (!entry || savingReview) return;
    setSavingReview(true);
    try {
      const updated = await api.updateSubmission(formId, entry.sub.id, {
        status: draftStatus,
        notes: draftNotes,
      });
      onReviewSaved({ id: updated.id, status: updated.status, notes: updated.notes });
      toast.success('审核状态与备注已保存');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存审核失败');
    } finally {
      setSavingReview(false);
    }
  };

  return (
    <StudioSheet
      open={Boolean(entry)}
      title="答卷详情"
      closeLabel="关闭答卷详情"
      onClose={onClose}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      {entry && (
        <>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-[#BFD3EE]/70 bg-[#F5F9FF]/90 p-4">
            {[
              ...(devMode ? ([['提交 ID', entry.sub.id]] as const) : []),
              ['回执码', entry.sub.receiptCode || '—'],
              ['提交时间', formatDate(entry.sub.createdAt)],
              ['耗时', formatDuration(entry.sub.meta.durationMs)],
              ...(devMode || entry.sub.paymentStatus !== 'none'
                ? ([['支付状态', paymentLabels[entry.sub.paymentStatus] ?? entry.sub.paymentStatus]] as const)
                : []),
              ...(devMode
                ? ([
                    ['同意政策版本', entry.sub.meta.policyVersion ?? '—'],
                    ['同意时间', formatDate(entry.sub.meta.consentTimestamp)],
                  ] as const)
                : []),
              [
                '来源 / 设备',
                [
                  entry.sub.meta.utmSource || '直接',
                  entry.sub.meta.deviceType ? deviceMeta[entry.sub.meta.deviceType]?.label : '',
                ]
                  .filter(Boolean)
                  .join(' · '),
              ],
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

          {!entry.data && (
            <div
              role="status"
              className={`mt-4 flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                entry.decryptFailed
                  ? 'border-[#FECACA] bg-[#FEF2F2] font-medium text-[#DC2626]'
                  : 'border-[#BFD3EE]/70 bg-[#F5F9FF] text-[#475569]'
              }`}
            >
              {entry.decryptFailed ? (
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
                  {entry.data ? (
                    <DetailAnswerValue field={f} value={entry.data[f.id]} submissionId={entry.sub.id} />
                  ) : (
                    <span className="text-[#94A3B8]">—</span>
                  )}
                </dd>
              </div>
            ))}

            {archivedFields.map((ref) => {
              const val = entry.data?.[ref.id];
              if (val === undefined && entry.data) return null;
              return (
                <div key={`arch-${ref.id}`} className="min-w-0 py-3">
                  <dt className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#64748B]">
                    <span className="min-w-0 break-words">{ref.label}</span>
                    <span className="rounded-full border border-[#CBD5E1] bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-medium text-[#475569]">
                      已删字段
                    </span>
                  </dt>
                  <dd className="mt-1 text-sm text-[#334155]">
                    {entry.data ? (
                      <DetailAnswerValue field={ref} value={val} submissionId={entry.sub.id} />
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
              onClick={() => onRequestDelete(entry.sub.id, entry.sub.receiptCode || entry.sub.id)}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#FCA5A5]/80 bg-white px-3 text-xs font-medium text-[#DC2626] transition-[border-color,background-color,transform] hover:border-[#DC2626] hover:bg-[#FEF2F2] active:scale-[0.97] disabled:opacity-40 sm:min-h-9"
            >
              <Trash2 aria-hidden="true" className="size-4" />
              删除答卷
            </button>
          </div>
        </>
      )}
    </StudioSheet>
  );
}
