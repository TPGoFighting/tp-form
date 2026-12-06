import { useEffect, useRef, useState } from 'react';
import { Check, Eye, EyeOff, Loader2, RotateCcw, Upload } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { api } from '../../core/api.ts';
import { useDevModeStore } from '../../core/stores/devModeStore.ts';
import { useStudioStore } from '../../core/stores/studioStore.ts';
import type { DedupePolicy, FormCover, FormSchema, FormSettings, ThemeConfig } from '../../shared/schema.ts';
import { THEME_PRESETS } from '../../shared/templates.ts';
import { COVER_PRESETS, FormLogoBadge } from '../ui/FormCover.tsx';
import { SegmentedControl, Setting, StudioSheet, SwitchSetting, studioButton, studioInput } from './StudioSheet.tsx';
import { VariableChips, insertAtCursor } from './VariableChips.tsx';

export const COVER_STYLES: ReadonlyArray<readonly [FormCover['style'], string]> = COVER_PRESETS.map(
  (preset) => [preset.style, preset.label] as const,
);

const COLOR_FIELDS: ReadonlyArray<{ key: 'accentColor' | 'backgroundColor' | 'surfaceColor' | 'textColor'; label: string; fallback: string }> = [
  { key: 'accentColor', label: '强调色', fallback: '#2563EB' },
  { key: 'backgroundColor', label: '背景色', fallback: '#EEF3FA' },
  { key: 'surfaceColor', label: '卡片底色', fallback: '#FFFFFF' },
  { key: 'textColor', label: '文字色', fallback: '#121A2B' },
];

const DEDUPE_OPTIONS: ReadonlyArray<{ value: DedupePolicy; label: string }> = [
  { value: 'none', label: '不限' },
  { value: 'device', label: '每设备一次' },
  { value: 'email', label: '每邮箱一次' },
  { value: 'ip', label: '每 IP 一次' },
];

const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';

function toLocalDateTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function toPickerHex(value: string, fallback: string): string {
  return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

export function ThemeSettingsDrawer() {
  const { form, themeDrawerOpen, themeDrawerTab, setThemeDrawerOpen, mutateForm } = useStudioStore(
    useShallow((s) => ({
      form: s.form,
      themeDrawerOpen: s.themeDrawerOpen,
      themeDrawerTab: s.themeDrawerTab,
      setThemeDrawerOpen: s.setThemeDrawerOpen,
      mutateForm: s.mutateForm,
    }))
  );
  const devMode = useDevModeStore((s) => s.devMode);
  const setDevMode = useDevModeStore((s) => s.setDevMode);

  const coverFileRef = useRef<HTMLInputElement>(null);
  const logoFileRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);
  const thankYouTitleRef = useRef<HTMLInputElement>(null);
  const thankYouMessageRef = useRef<HTMLTextAreaElement>(null);

  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const formId = form?.id;
  const storedSlug = form?.settings?.slug ?? form?.slug ?? '';
  const [slugDraft, setSlugDraft] = useState(storedSlug);
  const syncedFormIdRef = useRef<string | undefined>(formId);
  const lastEmittedSlugRef = useRef<string>(storedSlug);

  useEffect(() => {
    if (!formId) return;
    if (formId !== syncedFormIdRef.current || storedSlug !== lastEmittedSlugRef.current) {
      syncedFormIdRef.current = formId;
      lastEmittedSlugRef.current = storedSlug;
      setSlugDraft(storedSlug);
    }
  }, [formId, storedSlug]);

  if (!form) return null;

  const setForm = (patch: Partial<FormSchema>) => mutateForm((prev) => ({ ...prev, ...patch }));
  const setTheme = (patch: Partial<ThemeConfig>) =>
    mutateForm((prev) => ({
      ...prev,
      theme: { ...prev.theme, presetId: 'custom', ...patch },
    }));
  const setSettings = (patch: Partial<FormSettings>) =>
    mutateForm((prev) => ({
      ...prev,
      settings: { acceptingResponses: true, ...prev.settings, ...patch },
    }));

  const currentCoverStyle = form.cover?.style ?? 'none';
  const customCoverUrl = currentCoverStyle === 'custom' ? (form.cover?.value ?? '') : '';
  const cleanedSlug = sanitizeSlug(slugDraft);
  const slugTooShort = slugDraft.trim().length > 0 && cleanedSlug.length < 3;

  const handleUploadCover = async (file: File | undefined) => {
    if (!file) return;
    setCoverError(null);
    setUploadingCover(true);
    try {
      const uploaded = await api.uploadWorkspaceAsset(form.id, file);
      if (!uploaded.url) throw new Error('上传未返回图片地址');
      mutateForm((prev) => ({
        ...prev,
        cover: { ...prev.cover, style: 'custom', value: uploaded.url },
      }));
    } catch (error) {
      setCoverError(error instanceof Error ? error.message : '封面上传失败');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleUploadLogo = async (file: File | undefined) => {
    if (!file) return;
    setLogoError(null);
    setUploadingLogo(true);
    try {
      const uploaded = await api.uploadWorkspaceAsset(form.id, file);
      if (!uploaded.url) throw new Error('上传未返回图标地址');
      mutateForm((prev) => ({
        ...prev,
        cover: { style: 'none', ...prev.cover, logoVisible: true, logoUrl: uploaded.url },
      }));
    } catch (error) {
      setLogoError(error instanceof Error ? error.message : 'Logo 上传失败');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSlugChange = (raw: string) => {
    setSlugDraft(raw);
    const trimmed = raw.trim();
    if (trimmed === '') {
      lastEmittedSlugRef.current = '';
      setSettings({ slug: undefined });
      return;
    }
    const next = sanitizeSlug(trimmed);
    if (next.length >= 3) {
      lastEmittedSlugRef.current = next;
      setSettings({ slug: next });
    }
  };

  const handleSlugBlur = () => {
    const trimmed = slugDraft.trim();
    if (trimmed === '') {
      setSlugDraft('');
      return;
    }
    const next = sanitizeSlug(trimmed);
    if (next.length >= 3) {
      setSlugDraft(next);
      if (next !== lastEmittedSlugRef.current) {
        lastEmittedSlugRef.current = next;
        setSettings({ slug: next });
      }
    }
  };

  return (
    <StudioSheet open={themeDrawerOpen} title="外观与收集" onClose={() => setThemeDrawerOpen(false)}>
      <div className="space-y-5">
        <SegmentedControl
          label="设置类别"
          options={([['theme', '外观主题'], ['settings', '收集设置']] as const)}
          value={themeDrawerTab}
          onChange={(tab) => setThemeDrawerOpen(true, tab)}
        />
        {themeDrawerTab === 'theme' ? (
          <>
            <div className="grid gap-1.5">
              {THEME_PRESETS.map((preset) => {
                const active = form.theme.presetId === preset.id;
                return (
                  <button
                    type="button"
                    key={preset.id}
                    aria-pressed={active}
                    onClick={() => setTheme(preset.config)}
                    className={
                      'flex min-h-11 items-center gap-2.5 rounded-xl border px-3 text-left text-sm font-medium text-[#121A2B] transition-[transform,background-color,border-color] duration-150 active:scale-[0.985] ' +
                      (active
                        ? 'border-[#2563EB] bg-[#EFF6FF]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_0_0_1px_rgba(37,99,235,0.2)]'
                        : 'border-[#BFD3EE]/70 bg-white/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] hover:border-[#93C5FD] hover:bg-white')
                    }
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-6 shrink-0 place-items-center rounded-full border border-[#BFD3EE]/90 shadow-xs"
                      style={{
                        background: `linear-gradient(135deg, ${preset.config.backgroundColor} 0%, ${preset.config.surfaceColor} 50%, ${preset.config.textColor} 100%)`,
                      }}
                    >
                      <span
                        className="size-2.5 rounded-full ring-2 ring-white/90"
                        style={{ backgroundColor: preset.config.accentColor }}
                      />
                    </span>
                    <span className="flex-1 truncate">{preset.name}</span>
                    {active && <Check className="size-4 shrink-0 text-[#2563EB]" />}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[#121A2B]">封面</span>
                {currentCoverStyle === 'custom' && customCoverUrl && (
                  <span className="rounded-full border border-[#93C5FD] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
                    自定义封面
                  </span>
                )}
              </div>
              <div role="group" aria-label="封面" className="grid grid-cols-3 gap-2">
                {COVER_PRESETS.map((preset) => {
                  const active = currentCoverStyle === preset.style;
                  return (
                    <button
                      key={preset.style}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setForm({ cover: { ...form.cover, style: preset.style, value: undefined } })}
                      className={
                        'group relative aspect-[16/10] min-h-11 w-full overflow-hidden rounded-xl border text-left transition-[transform,border-color] duration-150 active:scale-[0.97] ' +
                        (active
                          ? 'border-[#2563EB] ring-2 ring-[#2563EB] ring-offset-1 ring-offset-white'
                          : 'border-[#BFD3EE]/75 hover:border-[#60A5FA]')
                      }
                    >
                      {preset.image ? (
                        <img
                          src={preset.image}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          style={{ objectPosition: preset.position ?? 'center' }}
                          className="size-full object-cover"
                        />
                      ) : preset.style === 'gradient' ? (
                        <div
                          aria-hidden="true"
                          className="size-full"
                          style={{
                            backgroundImage: 'linear-gradient(120deg, #DBEAFE 0%, #93C5FD 38%, #60A5FA 68%, #EFF6FF 100%)',
                          }}
                        />
                      ) : preset.style === 'solid' ? (
                        <div aria-hidden="true" className="size-full bg-[#152036]" />
                      ) : (
                        <div
                          aria-hidden="true"
                          className="grid size-full place-items-center bg-[#F5F8FD] p-1.5"
                        >
                          <div className="size-full rounded-lg border border-dashed border-[#BFD3EE]" />
                        </div>
                      )}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute top-1 right-1 grid size-4 place-items-center rounded-full bg-[#2563EB] text-white shadow-xs"
                        >
                          <Check className="size-2.5 stroke-[3]" />
                        </span>
                      )}
                      <span className="pointer-events-none absolute inset-x-1 bottom-1 flex justify-center">
                        <span
                          className={
                            'max-w-full truncate rounded-full px-1.5 py-0.5 text-[10px] font-medium leading-tight ' +
                            (preset.style === 'none'
                              ? 'border border-[#BFD3EE]/80 bg-white/92 text-[#475569]'
                              : 'bg-[#121A2B]/68 text-white backdrop-blur-sm')
                          }
                        >
                          {preset.label}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2 rounded-xl border border-[#BFD3EE]/70 bg-white/65 p-2.5">
                <div className="flex items-center gap-2">
                  <input
                    ref={coverFileRef}
                    type="file"
                    accept={IMAGE_ACCEPT}
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      void handleUploadCover(file);
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingCover}
                    onClick={() => coverFileRef.current?.click()}
                    className={studioButton + ' shrink-0'}
                  >
                    {uploadingCover ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                    <span>上传封面图</span>
                  </button>
                  <input
                    type="url"
                    inputMode="url"
                    aria-label="自定义封面图链接"
                    placeholder="图片链接"
                    value={customCoverUrl}
                    onChange={(event) => {
                      setCoverError(null);
                      const next = event.target.value;
                      if (next.trim() === '') {
                        if (currentCoverStyle === 'custom') {
                          setForm({ cover: { ...form.cover, style: 'none', value: undefined } });
                        }
                        return;
                      }
                      setForm({ cover: { ...form.cover, style: 'custom', value: next.trim() } });
                    }}
                    className={studioInput}
                  />
                </div>
                {coverError && <p className="text-xs text-[#BE123C]">{coverError}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <SwitchSetting
                label="显示图标"
                checked={form.cover?.logoVisible === true}
                onChange={(logoVisible) => setForm({ cover: { style: 'none', ...form.cover, logoVisible } })}
              />
              <div className="space-y-2 rounded-xl border border-[#BFD3EE]/70 bg-white/65 p-2.5">
                <div className="flex items-center gap-2">
                  <div className="shrink-0 [&>div]:mb-0 [&>div]:size-10 [&>div]:rounded-xl">
                    <FormLogoBadge logoUrl={form.cover?.logoUrl} />
                  </div>
                  <input
                    ref={logoFileRef}
                    type="file"
                    accept={IMAGE_ACCEPT}
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      void handleUploadLogo(file);
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingLogo}
                    onClick={() => logoFileRef.current?.click()}
                    className={studioButton + ' grow'}
                  >
                    {uploadingLogo ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                    <span>上传自定义 Logo</span>
                  </button>
                </div>
                <input
                  type="url"
                  inputMode="url"
                  aria-label="自定义 Logo 链接"
                  placeholder="Logo 图片链接"
                  value={form.cover?.logoUrl ?? ''}
                  onChange={(event) => {
                    setLogoError(null);
                    const value = event.target.value.trim();
                    setForm({
                      cover: {
                        style: 'none',
                        ...form.cover,
                        logoVisible: value ? true : form.cover?.logoVisible,
                        logoUrl: value || undefined,
                      },
                    });
                  }}
                  className={studioInput}
                />
                {form.cover?.logoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setLogoError(null);
                      setForm({ cover: { style: 'none', ...form.cover, logoUrl: undefined } });
                    }}
                    className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-[#2563EB] transition-colors hover:text-[#1D4ED8] sm:min-h-6"
                  >
                    <RotateCcw className="size-3" />
                    <span>恢复默认 TP 图标</span>
                  </button>
                )}
                {logoError && <p className="text-xs text-[#BE123C]">{logoError}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {COLOR_FIELDS.map(({ key, label, fallback }) => {
                const current = form.theme[key];
                return (
                  <Setting key={key} label={label}>
                    <div className="flex min-h-11 items-center gap-2 rounded-xl border border-[#BFD3EE]/80 bg-white/85 px-2 sm:min-h-9">
                      <input
                        type="color"
                        className="size-7 shrink-0 cursor-pointer rounded-lg border border-[#BFD3EE]/70 bg-transparent p-0.5"
                        value={toPickerHex(current, fallback)}
                        onChange={(event) => setTheme({ [key]: event.target.value })}
                      />
                      <span className="truncate font-mono text-xs uppercase text-[#475569]">{current}</span>
                    </div>
                  </Setting>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="text-sm font-medium text-[#121A2B]">按钮样式</div>
              <SegmentedControl
                label="按钮样式"
                value={form.theme.buttonStyle}
                options={([['solid', '实心'], ['outline', '描边']] as const)}
                onChange={(buttonStyle) => setTheme({ buttonStyle })}
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-sm font-medium text-[#121A2B]">圆角</div>
              <SegmentedControl
                label="圆角"
                value={form.theme.borderRadius}
                options={([['none', '直角'], ['sm', '小'], ['md', '中'], ['lg', '大'], ['full', '圆润']] as const)}
                onChange={(borderRadius) => setTheme({ borderRadius })}
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-sm font-medium text-[#121A2B]">字体</div>
              <SegmentedControl
                label="字体"
                value={form.theme.fontFamily}
                options={([['sans', '无衬线'], ['serif', '衬线'], ['mono', '等宽']] as const)}
                onChange={(fontFamily) => setTheme({ fontFamily })}
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-sm font-medium text-[#121A2B]">展示形态</div>
              <SegmentedControl
                label="展示形态"
                value={form.displayMode}
                options={([['classic', '经典分页'], ['card', '单题卡片']] as const)}
                onChange={(displayMode) => setForm({ displayMode })}
              />
            </div>

            <div className="space-y-3 border-t border-[#BFD3EE]/60 pt-4">
              <div className="space-y-2">
                <Setting label="表单简介">
                  <textarea
                    ref={descRef}
                    rows={2}
                    className={studioInput}
                    value={form.description}
                    onChange={(event) => setForm({ description: event.target.value })}
                  />
                </Setting>
                <VariableChips
                  form={form}
                  onInsert={(token) => setForm({ description: insertAtCursor(descRef.current, form.description, token) })}
                />
              </div>

              <Setting label="提交按钮文字">
                <input
                  className={studioInput}
                  value={form.submitLabel}
                  onChange={(event) => setForm({ submitLabel: event.target.value })}
                />
              </Setting>

              <div className="space-y-2">
                <Setting label="感谢页标题">
                  <input
                    ref={thankYouTitleRef}
                    className={studioInput}
                    value={form.thankYouTitle}
                    onChange={(event) => setForm({ thankYouTitle: event.target.value })}
                  />
                </Setting>
                <VariableChips
                  form={form}
                  onInsert={(token) =>
                    setForm({ thankYouTitle: insertAtCursor(thankYouTitleRef.current, form.thankYouTitle, token) })
                  }
                />
              </div>

              <div className="space-y-2">
                <Setting label="感谢页正文">
                  <textarea
                    ref={thankYouMessageRef}
                    rows={3}
                    className={studioInput}
                    value={form.thankYouMessage}
                    onChange={(event) => setForm({ thankYouMessage: event.target.value })}
                  />
                </Setting>
                <VariableChips
                  form={form}
                  onInsert={(token) =>
                    setForm({
                      thankYouMessage: insertAtCursor(thankYouMessageRef.current, form.thankYouMessage, token),
                    })
                  }
                />
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border border-[#BFD3EE]/70 bg-white/60 p-3">
              <SwitchSetting
                label="开启收集"
                checked={form.settings?.acceptingResponses !== false}
                onChange={(acceptingResponses) => setSettings({ acceptingResponses })}
              />
              <Setting label="停止收集提示">
                <textarea
                  rows={2}
                  className={studioInput}
                  value={form.settings?.closedMessage ?? ''}
                  onChange={(event) => setSettings({ closedMessage: event.target.value })}
                />
              </Setting>
              <Setting label="定时开放收集">
                <input
                  type="datetime-local"
                  className={studioInput}
                  value={toLocalDateTime(form.settings?.openAt)}
                  onChange={(event) => {
                    const date = new Date(event.target.value);
                    setSettings({ openAt: Number.isFinite(date.getTime()) ? date.toISOString() : undefined });
                  }}
                />
              </Setting>
              <Setting label="定时截止收集">
                <input
                  type="datetime-local"
                  className={studioInput}
                  value={toLocalDateTime(form.settings?.closeAt)}
                  onChange={(event) => {
                    const date = new Date(event.target.value);
                    setSettings({ closeAt: Number.isFinite(date.getTime()) ? date.toISOString() : undefined });
                  }}
                />
              </Setting>
              <Setting label="最大回收份数">
                <input
                  type="number"
                  min={1}
                  step={1}
                  placeholder="不限"
                  className={studioInput}
                  value={form.settings?.maxSubmissions ?? ''}
                  onChange={(event) =>
                    setSettings({ maxSubmissions: event.target.value ? Number(event.target.value) : undefined })
                  }
                />
              </Setting>
            </div>

            <div className="space-y-3 rounded-xl border border-[#BFD3EE]/70 bg-white/60 p-3">
              <Setting label="填写次数限制">
                <select
                  className={studioInput}
                  value={form.settings?.limitOnePerUser ?? 'none'}
                  onChange={(event) => setSettings({ limitOnePerUser: event.target.value as DedupePolicy })}
                >
                  {DEDUPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </Setting>
              <SwitchSetting
                label="允许再填一份"
                checked={form.settings?.allowResubmit !== false}
                onChange={(allowResubmit) => setSettings({ allowResubmit })}
              />
              <Setting label="访问密码">
                <div className="flex items-center gap-1.5">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="未设置"
                    className={studioInput}
                    value={form.settings?.accessPassword ?? ''}
                    onChange={(event) => setSettings({ accessPassword: event.target.value || undefined })}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? '隐藏访问密码' : '显示访问密码'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className={studioButton + ' shrink-0 px-2.5'}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Setting>
            </div>

            <div className="space-y-3 rounded-xl border border-[#BFD3EE]/70 bg-white/60 p-3">
              <Setting label="自定义短链">
                <div className="flex min-h-11 items-center overflow-hidden rounded-xl border border-[#BFD3EE]/80 bg-white/90 focus-within:border-[#2563EB] focus-within:ring-3 focus-within:ring-[#3B82F6]/15 sm:min-h-9">
                  <span className="shrink-0 border-r border-[#BFD3EE]/65 bg-[#F5F8FD] px-2.5 py-2 font-mono text-xs text-[#64748B]">
                    /f/
                  </span>
                  <input
                    type="text"
                    placeholder="kepler-2026"
                    value={slugDraft}
                    onChange={(event) => handleSlugChange(event.target.value)}
                    onBlur={handleSlugBlur}
                    className="min-h-11 w-full min-w-0 bg-transparent px-2.5 py-2 font-mono text-base text-[#121A2B] placeholder:text-[#94A3B8] outline-none sm:min-h-9 sm:text-sm"
                  />
                </div>
                {slugTooShort && <span className="block text-xs font-normal text-amber-700">至少 3 个字符</span>}
              </Setting>
              <Setting label="工作区文件夹">
                <input
                  type="text"
                  placeholder="招新 / 活动"
                  className={studioInput}
                  value={form.settings?.folder ?? ''}
                  onChange={(event) => setSettings({ folder: event.target.value || undefined })}
                />
              </Setting>
            </div>

            <div className="space-y-3 rounded-xl border border-[#BFD3EE]/70 bg-white/60 p-3">
              <Setting label="提交后跳转链接">
                <input
                  type="url"
                  inputMode="url"
                  placeholder="https://"
                  className={studioInput}
                  value={form.settings?.redirectUrl ?? ''}
                  onChange={(event) => setSettings({ redirectUrl: event.target.value || undefined })}
                />
              </Setting>
              <SwitchSetting
                label="显示进度条"
                checked={form.settings?.showProgressBar !== false}
                onChange={(showProgressBar) => setSettings({ showProgressBar })}
              />
            </div>

            <div className="border-t border-[#BFD3EE]/60 pt-3">
              <SwitchSetting
                label="开发者模式"
                checked={devMode}
                onChange={setDevMode}
              />
            </div>
          </div>
        )}
      </div>
    </StudioSheet>
  );
}
