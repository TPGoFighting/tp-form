import QRCode from 'qrcode';
import type { ResolvedShareMeta } from '../shared/shareMeta.ts';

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

export async function renderWechatPosterDataUrl(params: {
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
