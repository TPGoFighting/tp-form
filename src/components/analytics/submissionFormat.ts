import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { fieldRegistry } from '../../core/registry.ts';
import type { FormField, SubmissionRecord, SubmissionStatus, UploadedFileRef } from '../../shared/schema.ts';

const dateTime = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'medium', hour12: false });

export const paymentLabels: Record<SubmissionRecord['paymentStatus'], string> = {
  none: '无',
  paid: '已支付',
  pending: '待支付',
  failed: '支付失败',
  demo: '演示支付',
};

export const statusMeta: Record<SubmissionStatus, { label: string; cls: string }> = {
  new: { label: '新提交', cls: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]' },
  pending: { label: '待审核', cls: 'border-[#FCD34D] bg-[#FFFBEB] text-[#B45309]' },
  approved: { label: '已通过', cls: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]' },
  rejected: { label: '已拒绝', cls: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]' },
};

export const deviceMeta: Record<'mobile' | 'tablet' | 'desktop', { label: string; icon: typeof Smartphone }> = {
  mobile: { label: '手机', icon: Smartphone },
  tablet: { label: '平板', icon: Tablet },
  desktop: { label: '桌面', icon: Monitor },
};

export function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? dateTime.format(date) : value;
}

export function formatDuration(ms?: number | null): string {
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

export function isSignatureDataUrl(value: unknown): value is string {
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

export function parseFileRefs(value: unknown): UploadedFileRef[] {
  if (Array.isArray(value)) return value.filter(isFileRef);
  if (isFileRef(value)) return [value];
  return [];
}

export function formatAnswer(field: Pick<FormField, 'type'>, value: unknown): string {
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
