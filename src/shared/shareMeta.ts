import type { FormCoverStyle, FormSchema, ShareCoverPreset } from './schema.ts';

export type ResolvedShareCoverKey = Exclude<ShareCoverPreset, 'auto'>;

export interface ShareCoverOption {
  key: ResolvedShareCoverKey;
  label: string;
  squarePath: string;
  widePath: string;
}

export const SHARE_COVER_OPTIONS: ShareCoverOption[] = [
  { key: 'cube', label: '晶透徽标', squarePath: '/brand/share/sq-cube.jpg', widePath: '/brand/share/og-cube.jpg' },
  { key: 'arcade', label: '冰晶拱廊', squarePath: '/brand/share/sq-arcade.jpg', widePath: '/brand/share/og-arcade.jpg' },
  { key: 'gallery', label: '冰瓷展厅', squarePath: '/brand/share/sq-gallery.jpg', widePath: '/brand/share/og-gallery.jpg' },
  { key: 'checklist', label: '白瓷清单', squarePath: '/brand/share/sq-checklist.jpg', widePath: '/brand/share/og-checklist.jpg' },
  { key: 'dawn', label: '冰雪晨曦', squarePath: '/brand/share/sq-dawn.jpg', widePath: '/brand/share/og-dawn.jpg' },
  { key: 'desk', label: '办公静物', squarePath: '/brand/share/sq-desk.jpg', widePath: '/brand/share/og-desk.jpg' },
  { key: 'atrium', label: '光影中庭', squarePath: '/brand/share/sq-atrium.jpg', widePath: '/brand/share/og-atrium.jpg' },
  { key: 'mist', label: '雾岚水境', squarePath: '/brand/share/sq-mist.jpg', widePath: '/brand/share/og-mist.jpg' },
  { key: 'orb', label: '水晶球标', squarePath: '/brand/share/sq-orb.jpg', widePath: '/brand/share/og-orb.jpg' },
  { key: 'library', label: '天光书馆', squarePath: '/brand/share/sq-library.jpg', widePath: '/brand/share/og-library.jpg' },
  { key: 'moon', label: '月光舱室', squarePath: '/brand/share/sq-moon.jpg', widePath: '/brand/share/og-moon.jpg' },
];

export const SHARE_BADGE_PRESETS = ['官方表单', '诚邀填写', '活动报名', '问卷调研', '招新登记', '预约申请'] as const;

const VALID_KEYS = new Set<string>(SHARE_COVER_OPTIONS.map((o) => o.key));

const FORM_COVER_TO_SHARE: Record<FormCoverStyle, ResolvedShareCoverKey> = {
  none: 'cube',
  solid: 'cube',
  gradient: 'gallery',
  custom: 'cube',
  'tp-hero': 'checklist',
  'frosted-arcade': 'arcade',
  'frosted-dawn': 'dawn',
  'frosted-desk': 'desk',
  'frosted-atrium': 'atrium',
  'frosted-gallery': 'gallery',
  'frosted-mist': 'mist',
  'frosted-moon': 'moon',
  'frosted-library': 'library',
};

export function resolveShareCoverKey(schema: Pick<FormSchema, 'cover' | 'share'>): ResolvedShareCoverKey {
  const explicit = schema.share?.coverPreset;
  if (explicit && explicit !== 'auto' && VALID_KEYS.has(explicit)) {
    return explicit;
  }
  const style = schema.cover?.style ?? 'none';
  return FORM_COVER_TO_SHARE[style] ?? 'cube';
}

export function countAnswerableFields(schema: Pick<FormSchema, 'pages'>): number {
  return schema.pages.reduce(
    (sum, p) => sum + p.fields.filter((f) => !['heading', 'paragraph', 'divider', 'hidden'].includes(f.type)).length,
    0
  );
}

export function inferFormalBadge(schema: Pick<FormSchema, 'title' | 'share'>): string {
  const custom = schema.share?.badge?.trim();
  if (custom) return custom.slice(0, 12);
  const title = schema.title || '';
  if (/报名|峰会|大会|沙龙|活动|黑客松/.test(title)) return '活动报名';
  if (/调研|问卷|NPS|满意度|反馈|评价/.test(title)) return '问卷调研';
  if (/招新|招聘|面试|申请|简历/.test(title)) return '招新登记';
  if (/预购|订单|收款|购票|购买/.test(title)) return '在线预订';
  if (/登记|档案|备案|签到/.test(title)) return '信息登记';
  return '官方表单';
}

export function cleanText(value: string | undefined, maxLen: number): string {
  const normalized = (value ?? '').replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  if (normalized.length <= maxLen) return normalized;
  return normalized.slice(0, Math.max(1, maxLen - 1)).trimEnd() + '…';
}

export interface ResolvedShareMeta {
  pageTitle: string;
  cardTitle: string;
  description: string;
  badge: string;
  coverKey: ResolvedShareCoverKey;
  squareImageUrl: string;
  wideStaticImageUrl: string;
  ogImageUrl: string;
  canonicalUrl: string;
  questionCount: number;
  pageCount: number;
  estimatedMinutes: number;
  versionTag: string;
}

export function resolveFormShareMeta(schema: FormSchema, origin: string): ResolvedShareMeta {
  const base = origin.replace(/\/+$/, '');
  const rawTitle = cleanText(schema.share?.title, 44) || cleanText(schema.title, 44) || '在线信息登记表';
  const badge = inferFormalBadge(schema);
  const questionCount = countAnswerableFields(schema);
  const pageCount = Math.max(1, schema.pages.length);
  const estimatedMinutes = Math.max(1, Math.ceil(questionCount / 4));

  const customDesc = cleanText(schema.share?.description, 90);
  const formDesc = cleanText(schema.description, 90);
  const securityHint = schema.security?.e2eeEnabled ? ' · 端到端加密保护' : '';
  const fallbackDesc =
    questionCount > 0
      ? `诚邀您在线填写 · 共 ${questionCount} 项，预计耗时约 ${estimatedMinutes} 分钟${securityHint}。`
      : `TP Form 官方在线表单，点击即可安全填写并提交${securityHint}。`;

  const description = customDesc || formDesc || fallbackDesc;
  const coverKey = resolveShareCoverKey(schema);
  const stamp = Date.parse(schema.updatedAt) || schema.version || 1;
  const versionTag = `${schema.version}-${Math.floor(stamp / 1000)}`;

  return {
    pageTitle: `${rawTitle} — TP Form`,
    cardTitle: rawTitle,
    description,
    badge,
    coverKey,
    squareImageUrl: `${base}/brand/share/sq-${coverKey}.jpg`,
    wideStaticImageUrl: `${base}/brand/share/og-${coverKey}.jpg`,
    ogImageUrl: `${base}/og/f/${encodeURIComponent(schema.id)}.png?v=${encodeURIComponent(versionTag)}`,
    canonicalUrl: `${base}/f/${encodeURIComponent(schema.id)}`,
    questionCount,
    pageCount,
    estimatedMinutes,
    versionTag,
  };
}
