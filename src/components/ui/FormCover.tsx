import { useEffect, useState } from 'react';
import type { FormCover, FormCoverStyle } from '../../shared/schema.ts';

export interface CoverPresetMeta {
  style: FormCoverStyle;
  label: string;
  image?: string;
  position?: string;
}

export const COVER_PRESETS: CoverPresetMeta[] = [
  { style: 'none', label: '无封面' },
  { style: 'tp-hero', label: '磨砂清单', image: '/brand/frosted/hero-checklist.webp', position: 'center 55%' },
  { style: 'frosted-arcade', label: '冰晶拱廊', image: '/brand/frosted/cover-arcade.webp', position: 'center 46%' },
  { style: 'frosted-dawn', label: '冰雪晨曦', image: '/brand/frosted/cover-dawn.webp', position: 'center 48%' },
  { style: 'frosted-desk', label: '冰透桌景', image: '/brand/frosted/cover-desk.webp', position: 'center 48%' },
  { style: 'frosted-atrium', label: '光影中庭', image: '/brand/frosted/cover-atrium.webp', position: 'center 44%' },
  { style: 'frosted-gallery', label: '冰瓷展厅', image: '/brand/frosted/cover-gallery.webp', position: 'center 48%' },
  { style: 'frosted-mist', label: '雾岚水境', image: '/brand/frosted/cover-mist.webp', position: 'center 48%' },
  { style: 'frosted-moon', label: '月光观景舱', image: '/brand/frosted/cover-moon.webp', position: 'center 38%' },
  { style: 'frosted-library', label: '天光图书馆', image: '/brand/frosted/cover-library.webp', position: 'center 40%' },
  { style: 'gradient', label: '冰蓝光晕' },
  { style: 'solid', label: '深蓝瓷釉' },
];

const presetMap = new Map<FormCoverStyle, CoverPresetMeta>(
  COVER_PRESETS.map((preset) => [preset.style, preset]),
);

function resolveSafeImageUrl(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function FormCoverStrip({ cover }: { cover?: FormCover }) {
  if (!cover || cover.style === 'none') return null;
  const preset = presetMap.get(cover.style);
  const customImage = cover.style === 'custom' ? resolveSafeImageUrl(cover.value) : undefined;
  const imageSrc = customImage ?? preset?.image;

  return (
    <div
      aria-hidden="true"
      className="relative h-32 overflow-hidden sm:h-44"
      style={{
        backgroundColor: cover.style === 'solid' ? (cover.value || '#152036') : '#E7EFFA',
        backgroundImage:
          cover.style === 'gradient'
            ? 'linear-gradient(120deg, #DBEAFE 0%, #93C5FD 38%, #60A5FA 68%, #EFF6FF 100%)'
            : undefined,
      }}
    >
      {imageSrc && (
        <img
          src={imageSrc}
          alt=""
          loading="eager"
          decoding="async"
          style={{ objectPosition: customImage ? 'center' : (preset?.position ?? 'center') }}
          className="h-full w-full object-cover"
        />
      )}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-10"
        style={{
          background: 'linear-gradient(to top, rgba(15,23,42,0.12), transparent)',
        }}
      />
    </div>
  );
}

export function FormLogoBadge({ logoUrl }: { logoUrl?: string }) {
  const safeLogo = resolveSafeImageUrl(logoUrl);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    setLoadFailed(false);
  }, [safeLogo]);

  const showCustom = Boolean(safeLogo && !loadFailed);

  return (
    <div className="mb-3 grid size-12 place-items-center overflow-hidden rounded-2xl border border-[#BFD3EE]/80 bg-white/90 p-1 shadow-sm backdrop-blur-md sm:size-14">
      {showCustom ? (
        <img
          src={safeLogo}
          alt="表单图标"
          onError={() => setLoadFailed(true)}
          className="size-full rounded-xl object-cover"
        />
      ) : (
        <img
          src="/brand/frosted/tp-mark.webp"
          alt="TP"
          width={34}
          height={34}
          className="size-8 object-contain drop-shadow-[0_2px_6px_rgba(37,99,235,0.22)] sm:size-9"
        />
      )}
    </div>
  );
}
