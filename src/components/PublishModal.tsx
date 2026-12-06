import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Loader2,
  MessageCircle,
  Save,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useDevMode } from '../core/stores/devModeStore.ts';
import { useStudioStore } from '../core/stores/studioStore.ts';
import { fetchWechatShareConfigured } from '../core/wechatShare.ts';
import type { FormSchema, FormShareConfig, ShareCoverPreset } from '../shared/schema.ts';
import {
  SHARE_BADGE_PRESETS,
  SHARE_COVER_OPTIONS,
  resolveFormShareMeta,
  type ResolvedShareMeta,
} from '../shared/shareMeta.ts';
import { fireGlacialConfetti, SPRING_FLUID, SPRING_SNAPPY } from './ui/motion.ts';

type PublishTab = 'card' | 'link';
type PreviewMode = 'wechat' | 'wide';
type UtmChannel = '' | 'wechat' | 'xiaohongshu' | 'email' | 'poster';

const UTM_CHANNELS: ReadonlyArray<{ id: UtmChannel; label: string }> = [
  { id: '', label: '原始链接' },
  { id: 'wechat', label: '微信' },
  { id: 'xiaohongshu', label: '小红书' },
  { id: 'email', label: '邮件' },
  { id: 'poster', label: '海报' },
];

function traceRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const chars = Array.from(cleaned);
  const lines: string[] = [];
  let cursor = 0;

  for (let lineIdx = 0; lineIdx < maxLines && cursor < chars.length; lineIdx++) {
    let line = '';
    let end = cursor;
    let lastSpace = -1;
    while (end < chars.length) {
      const candidate = line + chars[end];
      if (ctx.measureText(candidate).width > maxWidth) break;
      if (chars[end] === ' ') lastSpace = end;
      line = candidate;
      end++;
    }
    if (end === cursor) {
      line = chars[cursor];
      end = cursor + 1;
    }
    const isLast = lineIdx === maxLines - 1;
    if (!isLast && end < chars.length && lastSpace > cursor && end - lastSpace < 10) {
      line = chars.slice(cursor, lastSpace).join('');
      end = lastSpace + 1;
    }
    line = line.trim();
    if (isLast && end < chars.length) {
      const seg = Array.from(line);
      while (seg.length > 1 && ctx.measureText(seg.join('') + '…').width > maxWidth) {
        seg.pop();
      }
      line = seg.join('').trimEnd() + '…';
    }
    if (line) lines.push(line);
    cursor = end;
    while (cursor < chars.length && chars[cursor] === ' ') cursor++;
  }
  return lines;
}

async function renderWechatPosterDataUrl(params: {
  meta: ResolvedShareMeta;
  shareUrl: string;
  e2eeEnabled: boolean;
}): Promise<string> {
  const { meta, shareUrl, e2eeEnabled } = params;
  const W = 750;
  const H = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器不支持 Canvas 绘图');

  const fontStack =
    '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  // Stage background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#E8F0FB');
  bg.addColorStop(0.5, '#F2F7FE');
  bg.addColorStop(1, '#E2ECF9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient ice-blue orbs
  const glowA = ctx.createRadialGradient(110, 90, 20, 110, 90, 340);
  glowA.addColorStop(0, 'rgba(147, 197, 253, 0.42)');
  glowA.addColorStop(1, 'rgba(147, 197, 253, 0)');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, W, H);

  const glowB = ctx.createRadialGradient(640, 1080, 20, 640, 1080, 360);
  glowB.addColorStop(0, 'rgba(191, 219, 254, 0.48)');
  glowB.addColorStop(1, 'rgba(191, 219, 254, 0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, W, H);

  // Main matte ceramic card
  const cardX = 44;
  const cardY = 44;
  const cardW = W - 88;
  const cardH = H - 88;

  ctx.save();
  ctx.shadowColor = 'rgba(18, 26, 43, 0.09)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.fill();
  ctx.restore();

  traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.strokeStyle = 'rgba(191, 211, 238, 0.95)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top cover block (clipped inside card top)
  const coverH = 388;
  const [coverImg, markImg, qrSrc] = await Promise.all([
    loadCanvasImage(meta.wideStaticImageUrl).then((img) => img ?? loadCanvasImage(meta.squareImageUrl)),
    loadCanvasImage('/brand/frosted/tp-mark.webp'),
    QRCode.toDataURL(shareUrl, {
      width: 440,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0F172A', light: '#FFFFFF' },
    }),
  ]);
  const qrImg = await loadCanvasImage(qrSrc);

  ctx.save();
  traceRoundedRect(ctx, cardX + 2, cardY + 2, cardW - 4, coverH, 34);
  ctx.clip();
  if (coverImg) {
    const scale = Math.max((cardW - 4) / coverImg.width, coverH / coverImg.height);
    const drawW = coverImg.width * scale;
    const drawH = coverImg.height * scale;
    const drawX = cardX + 2 + (cardW - 4 - drawW) / 2;
    const drawY = cardY + 2 + (coverH - drawH) / 2;
    ctx.drawImage(coverImg, drawX, drawY, drawW, drawH);
  } else {
    const fallback = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + coverH);
    fallback.addColorStop(0, '#DBEAFE');
    fallback.addColorStop(1, '#EFF6FF');
    ctx.fillStyle = fallback;
    ctx.fillRect(cardX + 2, cardY + 2, cardW - 4, coverH);
  }
  const scrim = ctx.createLinearGradient(0, cardY + coverH - 130, 0, cardY + coverH + 2);
  scrim.addColorStop(0, 'rgba(255, 255, 255, 0)');
  scrim.addColorStop(1, 'rgba(255, 255, 255, 0.94)');
  ctx.fillStyle = scrim;
  ctx.fillRect(cardX, cardY + coverH - 130, cardW, 134);
  ctx.restore();

  // Brand pill (top-left of cover)
  const pillY = cardY + 28;
  const brandX = cardX + 28;
  traceRoundedRect(ctx, brandX, pillY, 168, 46, 23);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(191, 211, 238, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (markImg) {
    ctx.drawImage(markImg, brandX + 12, pillY + 9, 28, 28);
  }
  ctx.fillStyle = '#121A2B';
  ctx.font = `700 18px ${fontStack}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('TP FORM', brandX + (markImg ? 48 : 22), pillY + 24);

  // Formal badge pill (top-right of cover)
  ctx.font = `600 18px ${fontStack}`;
  const badgeText = meta.badge || '官方表单';
  const badgeW = Math.max(108, Math.ceil(ctx.measureText(badgeText).width) + 38);
  const badgeX = cardX + cardW - 28 - badgeW;
  traceRoundedRect(ctx, badgeX, pillY, badgeW, 46, 23);
  ctx.fillStyle = 'rgba(37, 99, 235, 0.92)';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, badgeX + badgeW / 2, pillY + 24);
  ctx.textAlign = 'left';

  // Typography body
  const padX = cardX + 52;
  const textMaxW = cardW - 104;
  let cursorY = cardY + coverH + 20;

  ctx.textBaseline = 'top';
  ctx.fillStyle = '#121A2B';
  const titleSize = meta.cardTitle.length <= 12 ? 44 : meta.cardTitle.length <= 22 ? 38 : 34;
  ctx.font = `700 ${titleSize}px ${fontStack}`;
  const titleLines = wrapCanvasText(ctx, meta.cardTitle, textMaxW, 2);
  const titleStep = Math.round(titleSize * 1.32);
  for (const line of titleLines) {
    ctx.fillText(line, padX, cursorY);
    cursorY += titleStep;
  }

  cursorY += 14;
  ctx.fillStyle = '#475569';
  ctx.font = `400 23px ${fontStack}`;
  const descLines = wrapCanvasText(ctx, meta.description, textMaxW, 3);
  for (const line of descLines) {
    ctx.fillText(line, padX, cursorY);
    cursorY += 35;
  }

  // Meta pills row
  cursorY += 18;
  const chips = [
    meta.questionCount > 0 ? `共 ${meta.questionCount} 项` : '在线表单',
    `约 ${meta.estimatedMinutes} 分钟`,
    ...(e2eeEnabled ? ['端到端加密'] : []),
  ];
  ctx.font = `500 18px ${fontStack}`;
  ctx.textBaseline = 'middle';
  let chipX = padX;
  for (const chip of chips) {
    const cw = Math.ceil(ctx.measureText(chip).width) + 28;
    if (chipX + cw > cardX + cardW - 52) break;
    traceRoundedRect(ctx, chipX, cursorY, cw, 36, 18);
    ctx.fillStyle = '#EFF6FF';
    ctx.fill();
    ctx.strokeStyle = '#BFD3EE';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.fillStyle = '#1D4ED8';
    ctx.fillText(chip, chipX + 14, cursorY + 19);
    chipX += cw + 12;
  }

  // Dashed divider above QR stage
  const dividerY = cardY + cardH - 404;
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(191, 211, 238, 0.95)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, dividerY);
  ctx.lineTo(cardX + cardW - 52, dividerY);
  ctx.stroke();
  ctx.restore();

  // QR Box
  const qrFrameSize = 264;
  const qrFrameX = Math.round((W - qrFrameSize) / 2);
  const qrFrameY = dividerY + 34;

  ctx.save();
  ctx.shadowColor = 'rgba(37, 99, 235, 0.12)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  traceRoundedRect(ctx, qrFrameX, qrFrameY, qrFrameSize, qrFrameSize, 26);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  traceRoundedRect(ctx, qrFrameX, qrFrameY, qrFrameSize, qrFrameSize, 26);
  ctx.strokeStyle = '#BFD3EE';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (qrImg) {
    ctx.drawImage(qrImg, qrFrameX + 18, qrFrameY + 18, qrFrameSize - 36, qrFrameSize - 36);
  }

  // Scan caption + footer URL
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#121A2B';
  ctx.font = `600 22px ${fontStack}`;
  ctx.fillText('微信扫码或长按识别填写', W / 2, qrFrameY + qrFrameSize + 24);

  ctx.fillStyle = '#64748B';
  ctx.font = `400 16px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const displayUrl = shareUrl.replace(/^https?:\/\//i, '');
  const urlLine = wrapCanvasText(ctx, displayUrl, textMaxW, 1)[0] ?? displayUrl;
  ctx.fillText(urlLine, W / 2, qrFrameY + qrFrameSize + 58);

  return canvas.toDataURL('image/png');
}

export function PublishModal({
  open = true,
  form,
  onClose,
  justPublished = false,
}: {
  open?: boolean;
  form: FormSchema;
  onClose: () => void;
  justPublished?: boolean;
}) {
  const devMode = useDevMode();
  const mutateForm = useStudioStore((s) => s.mutateForm);
  const flushAutoSave = useStudioStore((s) => s.flushAutoSave);

  const [tab, setTab] = useState<PublishTab>('card');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('wechat');
  const [copied, setCopied] = useState<'link' | 'utm' | 'embed' | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [wechatConfigured, setWechatConfigured] = useState<boolean | null>(null);
  const [showWechatEnv, setShowWechatEnv] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [utmChannel, setUtmChannel] = useState<UtmChannel>('');
  const [utmCampaign, setUtmCampaign] = useState('');
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [posterBusy, setPosterBusy] = useState(false);
  const [ogDownloading, setOgDownloading] = useState(false);
  const confettiFiredRef = useRef(false);
  const prevOpenRef = useRef(open);
  const prevFormIdRef = useRef(form.id);

  const [draftShare, setDraftShare] = useState<FormShareConfig>(() => ({
    title: form.share?.title ?? '',
    description: form.share?.description ?? '',
    badge: form.share?.badge ?? '',
    coverPreset: form.share?.coverPreset ?? 'auto',
  }));

  const [ogNonce, setOgNonce] = useState(() => form.updatedAt);

  useEffect(() => {
    const reopened = open && !prevOpenRef.current;
    const switchedForm = form.id !== prevFormIdRef.current;
    prevOpenRef.current = open;
    prevFormIdRef.current = form.id;
    if (reopened || switchedForm) {
      setDraftShare({
        title: form.share?.title ?? '',
        description: form.share?.description ?? '',
        badge: form.share?.badge ?? '',
        coverPreset: form.share?.coverPreset ?? 'auto',
      });
      setOgNonce(form.updatedAt);
      setConfirmDiscard(false);
      setPosterUrl(null);
    }
  }, [open, form.id, form.share, form.updatedAt]);

  useEffect(() => {
    if (!open) {
      confettiFiredRef.current = false;
      setConfirmDiscard(false);
      return;
    }
    if (justPublished && !confettiFiredRef.current) {
      confettiFiredRef.current = true;
      fireGlacialConfetti();
    }
  }, [open, justPublished]);

  const origin = window.location.origin;
  const slugOrId = form.slug?.trim() || form.settings?.slug?.trim() || form.id;
  const publicUrl = `${origin}/f/${encodeURIComponent(slugOrId)}`;

  const utmUrl = useMemo(() => {
    const campaign = utmCampaign.trim();
    if (!utmChannel && !campaign) return publicUrl;
    const params = new URLSearchParams();
    if (utmChannel) {
      params.set('utm_source', utmChannel);
      params.set('utm_medium', utmChannel === 'email' ? 'email' : utmChannel === 'poster' ? 'offline' : 'social');
    }
    if (campaign) params.set('utm_campaign', campaign);
    return `${publicUrl}?${params.toString()}`;
  }, [publicUrl, utmChannel, utmCampaign]);

  const iframeId = `tp-form-${form.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const safeTitle = (form.title || 'TP Form').replace(/"/g, '&quot;');
  const embedCode = useMemo(() => {
    const allowedIds =
      slugOrId === form.id
        ? `d.formId === ${JSON.stringify(form.id)}`
        : `(d.formId === ${JSON.stringify(form.id)} || d.formId === ${JSON.stringify(slugOrId)})`;
    return [
      `<iframe id="${iframeId}" src="${publicUrl}" width="100%" height="680" style="border:0;border-radius:12px;" title="${safeTitle}"></iframe>`,
      `<script>`,
      `window.addEventListener('message', function(e) {`,
      `  if (e.origin !== ${JSON.stringify(origin)} || !e.data) return;`,
      `  var d = e.data;`,
      `  if (d.type === 'tp-form:resize' && ${allowedIds} && typeof d.height === 'number' && d.height > 0) {`,
      `    var el = document.getElementById(${JSON.stringify(iframeId)});`,
      `    if (el) el.style.height = Math.ceil(d.height) + 'px';`,
      `  }`,
      `});`,
      `</script>`,
    ].join('\n');
  }, [iframeId, publicUrl, safeTitle, origin, form.id, slugOrId]);

  const previewSchema = useMemo<FormSchema>(
    () => ({
      ...form,
      share: {
        title: draftShare.title?.trim() || undefined,
        description: draftShare.description?.trim() || undefined,
        badge: draftShare.badge?.trim() || undefined,
        coverPreset: draftShare.coverPreset && draftShare.coverPreset !== 'auto' ? draftShare.coverPreset : 'auto',
      },
    }),
    [form, draftShare]
  );

  const meta = useMemo(() => resolveFormShareMeta(previewSchema, origin), [previewSchema, origin]);
  const liveOgUrl = `${origin}/og/f/${encodeURIComponent(form.id)}.png?v=${encodeURIComponent(ogNonce)}`;

  const dirty =
    (draftShare.title?.trim() || '') !== (form.share?.title?.trim() || '') ||
    (draftShare.description?.trim() || '') !== (form.share?.description?.trim() || '') ||
    (draftShare.badge?.trim() || '') !== (form.share?.badge?.trim() || '') ||
    (draftShare.coverPreset || 'auto') !== (form.share?.coverPreset || 'auto');

  useEffect(() => {
    if (!dirty && confirmDiscard) setConfirmDiscard(false);
  }, [dirty, confirmDiscard]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void QRCode.toDataURL(publicUrl, {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});
    if (devMode) {
      void fetchWechatShareConfigured().then((ok) => {
        if (!cancelled) setWechatConfigured(ok);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [devMode, open, publicUrl]);

  const copyText = async (text: string, type: 'link' | 'utm' | 'embed') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      toast.success('已复制到剪贴板');
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      toast.error('复制失败，请手动复制');
    }
  };

  const saveShareConfig = useCallback(async (): Promise<boolean> => {
    if (saving || !dirty) return true;
    setSaving(true);
    try {
      const cleaned: FormShareConfig = {
        ...(draftShare.title?.trim() ? { title: draftShare.title.trim() } : {}),
        ...(draftShare.description?.trim() ? { description: draftShare.description.trim() } : {}),
        ...(draftShare.badge?.trim() ? { badge: draftShare.badge.trim() } : {}),
        ...(draftShare.coverPreset && draftShare.coverPreset !== 'auto'
          ? { coverPreset: draftShare.coverPreset }
          : {}),
      };
      mutateForm((prev) => ({
        ...prev,
        share: Object.keys(cleaned).length > 0 ? cleaned : undefined,
      }));
      await flushAutoSave();
      setOgNonce(String(Date.now()));
      toast.success('分享卡片已保存并生效');
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败，请重试');
      return false;
    } finally {
      setSaving(false);
    }
  }, [saving, dirty, draftShare, mutateForm, flushAutoSave]);

  const requestClose = useCallback(() => {
    if (posterUrl) {
      setPosterUrl(null);
      return;
    }
    if (dirty && !saving) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }, [dirty, saving, onClose, posterUrl]);

  const downloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `tpform-qr-${slugOrId}.png`;
    a.click();
  };

  const handleGeneratePoster = async () => {
    if (posterBusy) return;
    setPosterBusy(true);
    try {
      const targetUrl = devMode && (utmChannel || utmCampaign.trim()) ? utmUrl : publicUrl;
      const dataUrl = await renderWechatPosterDataUrl({
        meta,
        shareUrl: targetUrl,
        e2eeEnabled: Boolean(form.security?.e2eeEnabled),
      });
      setPosterUrl(dataUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '海报生成失败');
    } finally {
      setPosterBusy(false);
    }
  };

  const downloadPoster = () => {
    if (!posterUrl) return;
    const a = document.createElement('a');
    a.href = posterUrl;
    a.download = `tpform-poster-${slugOrId}.png`;
    a.click();
    toast.success('已下载 750×1200 分享海报');
  };

  const downloadWideOg = async () => {
    if (ogDownloading) return;
    setOgDownloading(true);
    try {
      const res = await fetch(liveOgUrl, { credentials: 'include' });
      if (!res.ok) throw new Error(`下载失败 (${res.status})`);
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const ext = contentType.includes('jpeg') || contentType.includes('jpg')
        ? 'jpg'
        : contentType.includes('webp')
          ? 'webp'
          : 'png';
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `tpform-og-${slugOrId}.${ext}`;
      a.click();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '海报下载失败');
    } finally {
      setOgDownloading(false);
    }
  };

  const activePreset: ShareCoverPreset = draftShare.coverPreset ?? 'auto';
  const headingLabel = justPublished ? '表单已发布' : form.status === 'published' ? '分享表单' : '分享预览';

  return (
    <>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (!next) requestClose();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay asChild>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 z-50 bg-[#0F172A]/30 backdrop-blur-sm"
            />
          </Dialog.Overlay>

          <Dialog.Content
            asChild
            aria-describedby={undefined}
            onEscapeKeyDown={(event) => {
              if (dirty) {
                event.preventDefault();
                setConfirmDiscard(true);
              }
            }}
            onPointerDownOutside={(event) => {
              if (dirty) {
                event.preventDefault();
                setConfirmDiscard(true);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={SPRING_SNAPPY}
              className="tp-glass-heavy fixed left-1/2 top-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[26px] border border-[#BFD3EE]/80 text-[#121A2B] focus:outline-none"
            >
              {/* Header */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#BFD3EE]/60 bg-white/65 px-5 py-3.5 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border border-[#93C5FD]/85 bg-gradient-to-br from-[#F8FBFF] to-[#DBEAFE] shadow-[0_6px_18px_-8px_rgba(37,99,235,0.4)]">
                    <img
                      src="/brand/frosted/tp-orb.webp"
                      alt=""
                      width={40}
                      height={40}
                      className="size-full scale-[1.24] object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <Dialog.Title className="flex items-center gap-2 truncate text-sm font-bold tracking-[-0.01em] text-[#121A2B] sm:text-base">
                      <span>{headingLabel}</span>
                      <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8]">
                        v{form.publishedVersion ?? form.version}
                      </span>
                    </Dialog.Title>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <div className="hidden rounded-xl border border-[#BFD3EE]/70 bg-[#E6EFFB]/70 p-0.5 sm:flex">
                    {(
                      [
                        { id: 'card', label: '分享卡片', icon: MessageCircle },
                        { id: 'link', label: devMode ? '链接与嵌入' : '分享链接', icon: Link2 },
                      ] as const
                    ).map(({ id, label, icon: Icon }) => {
                      const active = tab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setTab(id)}
                          className={`relative inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                            active ? 'text-white' : 'text-[#475569] hover:text-[#121A2B]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="publish-tab-pill"
                              transition={SPRING_SNAPPY}
                              className="absolute inset-0 rounded-lg bg-[#121A2B] shadow-xs"
                            />
                          )}
                          <Icon className="relative z-10 size-3.5" />
                          <span className="relative z-10">{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    aria-label="关闭弹窗"
                    onClick={requestClose}
                    className="grid size-11 place-items-center rounded-xl text-[#475569] transition-colors hover:bg-[#E5EFFB]/80 hover:text-[#121A2B] sm:size-8"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Dirty Close Inline Confirm Guard */}
              <AnimatePresence initial={false}>
                {confirmDiscard && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={SPRING_FLUID}
                    className="shrink-0 overflow-hidden border-b border-[#FCD34D]/80 bg-[#FFFBEB]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-xs text-[#92400E] sm:px-6">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <AlertTriangle className="size-3.5 shrink-0 text-[#D97706]" />
                        放弃未保存的卡片修改？
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => setConfirmDiscard(false)}
                          className="min-h-11 rounded-lg px-2.5 font-medium text-[#78350F] transition-colors hover:bg-[#FEF3C7] sm:min-h-7"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            setConfirmDiscard(false);
                            onClose();
                          }}
                          className="min-h-11 rounded-lg border border-[#F59E0B]/50 bg-white px-2.5 font-medium text-[#B45309] transition-colors hover:bg-[#FEF3C7] sm:min-h-7"
                        >
                          直接放弃
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            const ok = await saveShareConfig();
                            if (ok) {
                              setConfirmDiscard(false);
                              onClose();
                            }
                          }}
                          className="tp-btn-primary min-h-11 rounded-lg px-3 font-medium sm:min-h-7"
                        >
                          {saving ? '保存中…' : '保存并关闭'}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Mobile Tab Bar */}
              <div className="flex shrink-0 border-b border-[#BFD3EE]/50 bg-white/50 px-4 py-2 sm:hidden">
                <div className="grid w-full grid-cols-2 gap-1 rounded-xl border border-[#BFD3EE]/70 bg-[#E6EFFB]/70 p-0.5">
                  {(
                    [
                      { id: 'card', label: '分享卡片' },
                      { id: 'link', label: devMode ? '链接与嵌入' : '分享链接' },
                    ] as const
                  ).map(({ id, label }) => {
                    const active = tab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTab(id)}
                        className={`min-h-11 rounded-lg text-xs font-medium transition-colors ${
                          active ? 'bg-[#121A2B] text-white shadow-xs' : 'text-[#475569]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6">
                {tab === 'card' ? (
                  <div className="space-y-5">
                    {/* Live Card Preview + QR Code Stage */}
                    <div className="grid gap-4 sm:grid-cols-[1fr_168px]">
                      <div className="flex flex-col overflow-hidden rounded-2xl border border-[#BFD3EE]/75 bg-[#EDEDED]">
                        <div className="flex items-center justify-between border-b border-black/6 bg-[#F6F6F6] px-3 py-1.5">
                          <span className="text-[11px] font-medium text-[#555555]">
                            {previewMode === 'wechat' ? '微信转发卡片' : '飞书 / 钉钉 / 社交宽图'}
                          </span>
                          <div className="flex items-center gap-0.5 rounded-lg bg-black/5 p-0.5 text-[10px] font-medium">
                            <button
                              type="button"
                              onClick={() => setPreviewMode('wechat')}
                              className={`rounded-md px-2 py-0.5 transition-colors ${
                                previewMode === 'wechat' ? 'bg-white text-[#121A2B] shadow-2xs' : 'text-[#64748B]'
                              }`}
                            >
                              微信
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewMode('wide')}
                              className={`rounded-md px-2 py-0.5 transition-colors ${
                                previewMode === 'wide' ? 'bg-white text-[#121A2B] shadow-2xs' : 'text-[#64748B]'
                              }`}
                            >
                              宽图
                            </button>
                          </div>
                        </div>

                        {previewMode === 'wechat' ? (
                          <div className="flex flex-1 items-center justify-center p-4 sm:p-5">
                            <div className="flex w-full max-w-[290px] items-start justify-end gap-2">
                              <div className="relative min-w-0 flex-1 rounded-[8px] bg-white px-3 pt-2.5 pb-2 shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
                                <span
                                  aria-hidden="true"
                                  className="absolute top-3 -right-1.5 size-3 rotate-45 rounded-[1px] bg-white"
                                />
                                <h3 className="line-clamp-2 text-[14px] leading-[1.35] font-medium text-[#191919]">
                                  {meta.cardTitle}
                                </h3>
                                <div className="mt-1.5 flex items-start gap-2.5">
                                  <p className="line-clamp-3 min-w-0 flex-1 text-[11.5px] leading-[1.42] text-[#888888]">
                                    {meta.description}
                                  </p>
                                  <img
                                    src={meta.squareImageUrl}
                                    alt={meta.cardTitle}
                                    width={48}
                                    height={48}
                                    className="size-12 shrink-0 rounded-[4px] border border-black/5 object-cover"
                                  />
                                </div>
                                <div className="mt-2 flex items-center gap-1 border-t border-[#F0F0F0] pt-1.5 text-[10px] text-[#9A9A9A]">
                                  <img
                                    src="/brand/frosted/tp-mark.webp"
                                    alt=""
                                    width={12}
                                    height={12}
                                    className="size-3 object-contain"
                                  />
                                  <span>TP Form · {meta.badge}</span>
                                </div>
                              </div>
                              <div className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-[5px] bg-[#DBEAFE] ring-1 ring-black/6">
                                <img
                                  src="/brand/share/sq-cube.jpg"
                                  alt=""
                                  width={32}
                                  height={32}
                                  className="size-full object-cover"
                                />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-1 flex-col items-center justify-center bg-[#E8EFF9] p-3">
                            <div className="w-full overflow-hidden rounded-xl border border-[#BFD3EE]/80 bg-white shadow-xs">
                              <img
                                src={dirty ? meta.wideStaticImageUrl : liveOgUrl}
                                alt={meta.cardTitle}
                                className="aspect-[1200/630] w-full object-cover"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Scannable QR Code + Vertical Poster CTA */}
                      <div className="tp-ceramic-card flex flex-row items-center justify-between gap-3 rounded-2xl p-3 sm:flex-col sm:justify-center sm:text-center">
                        <div className="size-24 shrink-0 overflow-hidden rounded-xl border border-[#DCE7F7] bg-white p-1.5 sm:size-28">
                          {qrDataUrl ? (
                            <img src={qrDataUrl} alt="微信扫码填写与转发" className="size-full object-contain" />
                          ) : (
                            <div className="tp-shimmer size-full rounded-lg" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5 sm:w-full sm:flex-none">
                          <button
                            type="button"
                            onClick={() => void handleGeneratePoster()}
                            disabled={posterBusy}
                            className="tp-btn-ice inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-medium disabled:opacity-50 sm:min-h-7"
                          >
                            {posterBusy ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />}
                            生成分享海报
                          </button>
                          <button
                            type="button"
                            onClick={downloadQr}
                            disabled={!qrDataUrl}
                            className="inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-lg border border-[#BFD3EE]/80 bg-white px-2 text-[11px] font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8] active:scale-[0.97] disabled:opacity-40 sm:min-h-7"
                          >
                            <Download className="size-3" />
                            保存二维码
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Formal Share Fields */}
                    <div className="space-y-3 text-xs">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block space-y-1">
                          <span className="font-medium text-[#475569]">卡片标题</span>
                          <input
                            type="text"
                            maxLength={44}
                            value={draftShare.title ?? ''}
                            placeholder={form.title || '在线信息登记表'}
                            onChange={(e) => setDraftShare((s) => ({ ...s, title: e.target.value }))}
                            className="h-11 w-full rounded-xl border border-[#BFD3EE]/80 bg-white/90 px-3 text-sm text-[#121A2B] placeholder:text-[#94A3B8] outline-none transition-colors focus:border-[#3B82F6] focus:bg-white sm:h-9 sm:text-xs"
                          />
                        </label>
                        <div className="space-y-1">
                          <span className="block font-medium text-[#475569]">正式角标</span>
                          <div className="flex flex-wrap gap-1">
                            {SHARE_BADGE_PRESETS.map((preset) => {
                              const selected = (draftShare.badge?.trim() || meta.badge) === preset;
                              return (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setDraftShare((s) => ({ ...s, badge: preset }))}
                                  className={`min-h-9 rounded-full border px-2.5 text-[11px] font-medium transition-colors active:scale-[0.96] sm:min-h-7 ${
                                    selected
                                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                                      : 'border-[#BFD3EE]/70 bg-white/80 text-[#475569] hover:border-[#93C5FD]'
                                  }`}
                                >
                                  {preset}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <label className="block space-y-1">
                        <span className="font-medium text-[#475569]">卡片摘要</span>
                        <textarea
                          rows={2}
                          maxLength={90}
                          value={draftShare.description ?? ''}
                          placeholder={meta.description}
                          onChange={(e) => setDraftShare((s) => ({ ...s, description: e.target.value }))}
                          className="w-full resize-none rounded-xl border border-[#BFD3EE]/80 bg-white/90 px-3 py-2 text-sm text-[#121A2B] placeholder:text-[#94A3B8] outline-none transition-colors focus:border-[#3B82F6] focus:bg-white sm:text-xs"
                        />
                      </label>

                      <div className="space-y-1.5">
                        <span className="block font-medium text-[#475569]">正式封面图</span>
                        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                          <button
                            type="button"
                            onClick={() => setDraftShare((s) => ({ ...s, coverPreset: 'auto' }))}
                            className={`group relative flex w-16 shrink-0 flex-col items-center gap-1 rounded-xl border p-1 transition-colors active:scale-[0.96] ${
                              activePreset === 'auto'
                                ? 'border-[#2563EB] bg-[#EFF6FF] ring-1 ring-[#2563EB]'
                                : 'border-[#BFD3EE]/70 bg-white/80 hover:border-[#93C5FD]'
                            }`}
                          >
                            <div className="grid size-12 place-items-center rounded-lg bg-[#EEF4FC] text-[#2563EB]">
                              <ImageIcon className="size-4" />
                            </div>
                            <span className="w-full truncate text-center text-[10px] font-medium text-[#121A2B]">
                              跟随封面
                            </span>
                          </button>
                          {SHARE_COVER_OPTIONS.map((opt) => {
                            const selected = activePreset === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => setDraftShare((s) => ({ ...s, coverPreset: opt.key }))}
                                className={`relative flex w-16 shrink-0 flex-col items-center gap-1 rounded-xl border p-1 transition-colors active:scale-[0.96] ${
                                  selected
                                    ? 'border-[#2563EB] bg-[#EFF6FF] ring-1 ring-[#2563EB]'
                                    : 'border-[#BFD3EE]/70 bg-white/80 hover:border-[#93C5FD]'
                                }`}
                              >
                                <img
                                  src={opt.squarePath}
                                  alt={opt.label}
                                  width={48}
                                  height={48}
                                  className="size-12 rounded-lg object-cover"
                                />
                                <span className="w-full truncate text-center text-[10px] font-medium text-[#121A2B]">
                                  {opt.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Honest WeChat JS-SDK status pill */}
                    {devMode && (
                    <div
                      className={`rounded-xl border px-3 py-2 text-[11px] ${
                        wechatConfigured === true
                          ? 'border-[#A7F3D0] bg-[#ECFDF5]/80 text-[#065F46]'
                          : wechatConfigured === false
                            ? 'border-[#FCD34D]/80 bg-[#FFFBEB]/85 text-[#92400E]'
                            : 'border-[#BFD3EE]/65 bg-[#F5F9FF]/80 text-[#475569]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <span
                            className={`size-2 shrink-0 rounded-full ${
                              wechatConfigured === true
                                ? 'bg-[#10B981]'
                                : wechatConfigured === false
                                  ? 'bg-[#D97706]'
                                  : 'bg-[#94A3B8]'
                            }`}
                          />
                          {wechatConfigured === true
                            ? 'JS-SDK 已启用'
                            : wechatConfigured === false
                              ? '未配置 JS-SDK'
                              : '检测 JS-SDK…'}
                        </span>
                        {wechatConfigured === false && (
                          <button
                            type="button"
                            onClick={() => setShowWechatEnv((v) => !v)}
                            className="text-[11px] font-medium text-[#B45309] underline-offset-2 hover:underline"
                          >
                            {showWechatEnv ? '收起' : '接入配置'}
                          </button>
                        )}
                      </div>
                      <AnimatePresence initial={false}>
                        {showWechatEnv && wechatConfigured === false && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={SPRING_FLUID}
                            className="overflow-hidden"
                          >
                            <div className="mt-2 border-t border-[#FCD34D]/60 pt-2">
                              <pre className="overflow-x-auto rounded-lg bg-[#0F172A] px-2.5 py-2 font-mono text-[10px] text-[#E2E8F0]">
{`WECHAT_APPID=wx...
WECHAT_APPSECRET=...
WECHAT_VERIFY_FILENAME=MP_verify_xxx.txt
WECHAT_VERIFY_CONTENT=xxx`}
                              </pre>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4 text-xs">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="font-medium text-[#475569]">公开填写链接</label>
                        {slugOrId !== form.id && (
                          <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-mono text-[10px] font-medium text-[#1D4ED8]">
                            slug: {slugOrId}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                        <input
                          type="text"
                          readOnly
                          value={publicUrl}
                          className="h-11 min-w-0 flex-1 rounded-xl border border-[#BFD3EE]/80 bg-white/85 px-3 font-mono text-xs text-[#121A2B] outline-none focus:border-[#3B82F6] sm:h-9"
                        />
                        <button
                          type="button"
                          onClick={() => void copyText(publicUrl, 'link')}
                          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-[#BFD3EE]/80 bg-white/90 px-3 font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8] sm:min-h-0 sm:h-9"
                        >
                          {copied === 'link' ? <Check className="h-3.5 w-3.5 text-[#2563EB]" /> : <Copy className="h-3.5 w-3.5" />}
                          复制
                        </button>
                        <a
                          href={publicUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="tp-btn-ice inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-3.5 font-medium sm:min-h-0 sm:h-9"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          打开
                        </a>
                      </div>
                    </div>

                    {/* UTM Channel Link Builder */}
                    {devMode && (
                    <div className="rounded-2xl border border-[#BFD3EE]/70 bg-[#F5F9FF]/80 p-3.5">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-[#121A2B]">渠道链接（UTM）</span>
                        <div className="flex flex-wrap gap-1">
                          {UTM_CHANNELS.map((ch) => {
                            const active = utmChannel === ch.id;
                            return (
                              <button
                                key={ch.id || 'none'}
                                type="button"
                                onClick={() => setUtmChannel(ch.id)}
                                className={`min-h-9 rounded-full border px-2.5 text-[11px] font-medium transition-colors sm:min-h-6 ${
                                  active
                                    ? 'border-[#2563EB] bg-[#2563EB] text-white'
                                    : 'border-[#BFD3EE]/80 bg-white text-[#475569] hover:border-[#93C5FD]'
                                }`}
                              >
                                {ch.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                        <input
                          type="text"
                          value={utmCampaign}
                          maxLength={60}
                          onChange={(e) => setUtmCampaign(e.target.value)}
                          placeholder="utm_campaign"
                          className="h-11 w-full rounded-xl border border-[#BFD3EE]/80 bg-white px-3 text-xs text-[#121A2B] placeholder:text-[#94A3B8] outline-none focus:border-[#3B82F6] sm:h-8 sm:w-48 sm:shrink-0"
                        />
                        <input
                          type="text"
                          readOnly
                          value={utmUrl}
                          className="h-11 min-w-0 flex-1 rounded-xl border border-[#BFD3EE]/70 bg-white/80 px-2.5 font-mono text-[11px] text-[#334155] outline-none sm:h-8"
                        />
                        <button
                          type="button"
                          onClick={() => void copyText(utmUrl, 'utm')}
                          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-[#BFD3EE]/80 bg-white px-3 font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8] sm:min-h-0 sm:h-8"
                        >
                          {copied === 'utm' ? <Check className="size-3.5 text-[#2563EB]" /> : <Copy className="size-3.5" />}
                          复制渠道链接
                        </button>
                      </div>
                    </div>
                    )}

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#475569]">
                          <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                          动态社交宽图（1200×630）
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            disabled={posterBusy}
                            onClick={() => void handleGeneratePoster()}
                            className="inline-flex items-center gap-1 font-medium text-[#121A2B] hover:text-[#2563EB] disabled:opacity-50"
                          >
                            <Sparkles className="size-3 text-[#2563EB]" />
                            竖版海报
                          </button>
                          <button
                            type="button"
                            disabled={ogDownloading}
                            onClick={() => void downloadWideOg()}
                            className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline disabled:opacity-50"
                          >
                            <Download className="size-3" />
                            {ogDownloading ? '下载中…' : '下载宽图'}
                          </button>
                        </div>
                      </div>
                      <div className="overflow-hidden rounded-xl border border-[#BFD3EE]/80 bg-[#EEF4FC]">
                        <img src={liveOgUrl} alt={meta.cardTitle} className="aspect-[1200/630] w-full object-cover" />
                      </div>
                    </div>

                    {devMode && (
                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 font-medium text-[#475569]">
                        <Code2 className="h-3.5 w-3.5" />
                        自适应高度嵌入代码 (iframe + postMessage)
                      </label>
                      <textarea
                        readOnly
                        rows={6}
                        value={embedCode}
                        className="w-full rounded-xl border border-[#BFD3EE]/80 bg-white/85 p-3 font-mono text-[11px] leading-relaxed text-[#121A2B] outline-none focus:border-[#3B82F6]"
                      />
                      <button
                        type="button"
                        onClick={() => void copyText(embedCode, 'embed')}
                        className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#BFD3EE]/80 bg-white/90 px-3 font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8] sm:min-h-0 sm:h-8"
                      >
                        {copied === 'embed' ? <Check className="h-3.5 w-3.5 text-[#2563EB]" /> : <Copy className="h-3.5 w-3.5" />}
                        复制嵌入代码
                      </button>
                    </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer Action Bar */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#BFD3EE]/60 bg-white/75 px-5 py-3 sm:px-6">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText(publicUrl, 'link')}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#BFD3EE]/80 bg-white px-3 text-xs font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8] active:scale-[0.97] sm:min-h-9"
                  >
                    {copied === 'link' ? <Check className="size-3.5 text-[#2563EB]" /> : <Copy className="size-3.5" />}
                    {copied === 'link' ? '已复制链接' : '复制链接'}
                  </button>
                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-[#BFD3EE]/80 bg-white px-3 text-xs font-medium text-[#475569] transition-colors hover:border-[#3B82F6] hover:text-[#121A2B] sm:min-h-9"
                  >
                    <ExternalLink className="size-3.5" />
                    打开表单
                  </a>
                </div>

                {tab === 'card' && (
                  <button
                    type="button"
                    disabled={!dirty || saving}
                    onClick={() => void saveShareConfig()}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-medium transition-[opacity,transform] active:scale-[0.97] sm:min-h-9 ${
                      dirty ? 'tp-btn-ice' : 'cursor-default bg-[#EBF2FC] text-[#64748B]'
                    } disabled:opacity-60`}
                  >
                    {dirty ? <Save className="size-3.5" /> : <Check className="size-3.5 text-[#2563EB]" />}
                    {saving ? '保存中…' : dirty ? '保存卡片设置' : '卡片已同步'}
                  </button>
                )}
              </div>
            </motion.div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Vertical 750x1200 WeChat Poster Preview Modal */}
      <Dialog.Root open={Boolean(posterUrl)} onOpenChange={(next) => { if (!next) setPosterUrl(null); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#0F172A]/45 backdrop-blur-sm" />
          <Dialog.Content
            aria-describedby={undefined}
            className="tp-glass-heavy fixed top-1/2 left-1/2 z-[60] flex max-h-[92dvh] w-[calc(100%-2rem)] max-w-sm -translate-1/2 flex-col overflow-hidden rounded-3xl border border-[#BFD3EE]/80 text-[#121A2B] shadow-2xl focus:outline-none"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#BFD3EE]/60 bg-white/70 px-4 py-2.5">
              <Dialog.Title className="text-sm font-semibold text-[#121A2B]">
                微信分享海报 · 750×1200
              </Dialog.Title>
              <Dialog.Close
                aria-label="关闭海报预览"
                className="grid size-11 place-items-center rounded-xl text-[#475569] transition-colors hover:bg-[#E5EFFB]/80 hover:text-[#121A2B] sm:size-8"
              >
                <X className="size-4" />
              </Dialog.Close>
            </div>
            <div className="flex-1 overflow-y-auto bg-[#E8EFF9]/80 p-4">
              {posterUrl && (
                <img
                  src={posterUrl}
                  alt={`${meta.cardTitle} 分享海报`}
                  className="mx-auto w-full rounded-2xl border border-[#BFD3EE]/80 shadow-md"
                />
              )}
            </div>
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#BFD3EE]/60 bg-white/80 px-4 py-3">
              <button
                type="button"
                onClick={() => setPosterUrl(null)}
                className="min-h-11 rounded-xl border border-[#BFD3EE]/80 bg-white px-3.5 text-xs font-medium text-[#475569] transition-colors hover:text-[#121A2B] sm:min-h-9"
              >
                关闭
              </button>
              <button
                type="button"
                onClick={downloadPoster}
                className="tp-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-medium sm:min-h-9"
              >
                <Download className="size-3.5" />
                下载 PNG
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
