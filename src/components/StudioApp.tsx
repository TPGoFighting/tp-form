import { Suspense, lazy, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { Monitor, Smartphone, Tablet, X } from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { navigate } from '../core/router.ts';
import { useAuthStore } from '../core/stores/authStore.ts';
import { useDevMode } from '../core/stores/devModeStore.ts';
import { useStudioStore, type ViewportSize } from '../core/stores/studioStore.ts';
import { useWorkspaceStore } from '../core/stores/workspaceStore.ts';
import { AuthPage } from './auth/AuthPage.tsx';
import { STUDIO_TABS, TopBar } from './TopBar.tsx';
import { ContextualInspectorDrawer } from './studio/ContextualInspectorDrawer.tsx';
import { ThemeSettingsDrawer } from './studio/ThemeSettingsDrawer.tsx';
import { FormRenderer } from './FormRenderer.tsx';
import { FeedbackWidget } from './FeedbackWidget.tsx';
import { FloatingAiOrbButton, type AgentOrbState } from './ai/AgentOrb.tsx';
import { StudioSkeleton, TooltipProvider } from './ui/Primitives.tsx';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from './ui/motion.ts';

const WorkspaceDashboard = lazy(() =>
  import('./workspace/WorkspaceDashboard.tsx').then((m) => ({ default: m.WorkspaceDashboard }))
);
const DocumentEditor = lazy(() =>
  import('./studio/DocumentEditor.tsx').then((m) => ({ default: m.DocumentEditor }))
);
const AiFormDrawer = lazy(() =>
  import('./AiFormDrawer.tsx').then((m) => ({ default: m.AiFormDrawer }))
);
const CommandPalette = lazy(() =>
  import('./CommandPalette.tsx').then((m) => ({ default: m.CommandPalette }))
);
const LogicView = lazy(() => import('./LogicView.tsx').then((m) => ({ default: m.LogicView })));
const IntegrationsView = lazy(() =>
  import('./IntegrationsView.tsx').then((m) => ({ default: m.IntegrationsView }))
);
const DataAnalyticsView = lazy(() =>
  import('./DataAnalyticsView.tsx').then((m) => ({ default: m.DataAnalyticsView }))
);
const PublishModal = lazy(() => import('./PublishModal.tsx').then((m) => ({ default: m.PublishModal })));

const PREVIEW_VIEWPORTS: Array<{ id: ViewportSize; label: string; icon: typeof Monitor }> = [
  { id: 'desktop', label: '桌面', icon: Monitor },
  { id: 'tablet', label: '平板', icon: Tablet },
  { id: 'mobile', label: '手机', icon: Smartphone },
];

const FROSTED_STAGE_GRADIENT =
  'radial-gradient(62% 52% at 12% 0%, rgba(147, 197, 253, 0.28) 0%, rgba(147, 197, 253, 0) 68%), radial-gradient(50% 48% at 88% 8%, rgba(186, 230, 253, 0.24) 0%, rgba(186, 230, 253, 0) 66%), radial-gradient(46% 42% at 50% 100%, rgba(191, 219, 254, 0.18) 0%, rgba(191, 219, 254, 0) 70%)';

function StudioShell({ formId }: { formId: string }) {
  const { form, activeTab, aiOpen, viewport, setActiveTab, setAiOpen, setViewport, publishCurrentForm } =
    useStudioStore();
  const devMode = useDevMode();
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [justPublished, setJustPublished] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [aiMounted, setAiMounted] = useState(aiOpen);
  const [aiOrbState, setAiOrbState] = useState<AgentOrbState>('idle');

  useEffect(() => {
    let active = true;
    const studio = useStudioStore.getState();
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    const initialTab =
      tabParam === 'logic' || tabParam === 'integrations' || tabParam === 'data' || tabParam === 'build'
        ? tabParam
        : 'build';
    studio.setActiveTab(initialTab);
    setLoadError('');
    void useWorkspaceStore
      .getState()
      .fetchForms()
      .catch(() => {
        if (active) toast.error('表单列表加载失败');
      });
    void studio
      .loadForm(formId)
      .then(() => {
        if (active) setLoaded(true);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : '加载表单失败');
      });
    return () => {
      active = false;
    };
  }, [formId, attempt]);

  useEffect(() => {
    if (aiOpen) setAiMounted(true);
  }, [aiOpen]);

  useEffect(() => {
    if (!devMode) setCommandOpen(false);
  }, [devMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!loaded || e.repeat || !(e.metaKey || e.ctrlKey)) return;
      if (e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setAiOpen(!useStudioStore.getState().aiOpen);
      } else if (e.key.toLowerCase() === 'k') {
        if (!devMode) return;
        e.preventDefault();
        setCommandOpen((open) => !open);
      } else if (e.key.toLowerCase() === 'z') {
        const target = e.target as HTMLElement | null;
        if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '')) return;
        e.preventDefault();
        const studio = useStudioStore.getState();
        if (e.shiftKey) studio.redo();
        else studio.undo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [devMode, loaded, setAiOpen]);

  if (loadError) {
    return (
      <main className="tp-stage-bg grid min-h-dvh place-content-center gap-4 p-5 text-center text-[#121A2B]">
        <p role="alert" className="break-words text-sm">
          {loadError}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className="min-h-11 rounded-xl border border-[#BFD3EE]/80 bg-white/85 px-4 text-sm font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8]"
            onClick={() => navigate('/')}
          >
            返回工作区
          </button>
          <button
            type="button"
            className="tp-btn-primary min-h-11 rounded-xl px-4 text-sm font-medium"
            onClick={() => setAttempt((value) => value + 1)}
          >
            重新加载
          </button>
        </div>
      </main>
    );
  }

  if (!loaded || form?.id !== formId) {
    return (
      <main className="tp-stage-bg flex min-h-dvh" aria-label="加载工作室" role="status">
        <StudioSkeleton />
      </main>
    );
  }

  const publish = async () => {
    if (publishing) return;
    setPublishing(true);
    try {
      if (await publishCurrentForm()) {
        setJustPublished(true);
        setPublishOpen(true);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '发布失败');
    } finally {
      setPublishing(false);
    }
  };

  const isFrostedPreview = form.theme.presetId === 'tp-frosted' || form.theme.presetId === 'glacial-mist';
  const previewSurfaceStyle = {
    backgroundColor: form.theme.backgroundColor,
    ...(isFrostedPreview ? { backgroundImage: FROSTED_STAGE_GRADIENT } : {}),
  };

  return (
    <div className="tp-stage-bg flex h-dvh flex-col overflow-hidden">
      <TopBar
        onOpenPreview={() => setPreviewOpen(true)}
        onPublish={() => void publish()}
        onOpenShare={() => {
          setJustPublished(false);
          setPublishOpen(true);
        }}
        publishing={publishing}
        onOpenCommand={() => {
          if (devMode) setCommandOpen(true);
        }}
      />

      <div className="relative flex flex-1 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
            className="flex min-w-0 flex-1 overflow-hidden"
          >
            {activeTab === 'build' && (
              <Suspense fallback={<StudioSkeleton />}>
                <DocumentEditor />
              </Suspense>
            )}
            {activeTab === 'logic' && (
              <Suspense fallback={<StudioSkeleton />}>
                <LogicView />
              </Suspense>
            )}
            {activeTab === 'integrations' && (
              <Suspense fallback={<StudioSkeleton />}>
                <IntegrationsView />
              </Suspense>
            )}
            {activeTab === 'data' && (
              <Suspense fallback={<StudioSkeleton />}>
                <DataAnalyticsView />
              </Suspense>
            )}
          </motion.div>
        </AnimatePresence>

        {(aiMounted || aiOpen) && (
          <Suspense fallback={null}>
            <AiFormDrawer
              open={aiOpen}
              onOpenChange={setAiOpen}
              onOpenPreview={() => setPreviewOpen(true)}
              onStreamingStateChange={setAiOrbState}
            />
          </Suspense>
        )}

        <FloatingAiOrbButton open={aiOpen} onOpen={() => setAiOpen(true)} state={aiOrbState} />
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <div className="pb-safe z-30 shrink-0 px-3 pt-1.5 md:hidden">
        <nav
          aria-label="移动端工作室导航"
          className="tp-glass-heavy mx-auto flex max-w-md items-center justify-around rounded-2xl border px-1.5 py-1"
        >
          {STUDIO_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[46px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-medium transition-colors ${
                  active ? 'text-[#2563EB]' : 'text-[#64748B] hover:text-[#121A2B]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-dot"
                    transition={SPRING_SNAPPY}
                    className="absolute top-1 h-1 w-5 rounded-full bg-[#2563EB]"
                  />
                )}
                <Icon className="h-4 w-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Accessible Radix Preview Overlay */}
      <Dialog.Root open={previewOpen} onOpenChange={setPreviewOpen}>
        <AnimatePresence>
          {previewOpen && (
            <Dialog.Portal forceMount>
              <Dialog.Content asChild aria-describedby={undefined}>
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 12 }}
                  transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                  className="tp-stage-bg fixed inset-0 z-50 flex flex-col focus:outline-none"
                >
                  <Dialog.Title className="sr-only">实时试填预览</Dialog.Title>
                  <div className="tp-glass flex min-h-12 shrink-0 items-center justify-between gap-2 border-b px-3 py-1 sm:px-4">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <img
                        src="/brand/frosted/tp-mark.webp"
                        alt="TP"
                        width={22}
                        height={22}
                        className="h-[22px] w-[22px] shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(37,99,235,0.22)]"
                      />
                      <span className="truncate text-xs font-semibold text-[#121A2B]">
                        {form.title || '未命名表单'}
                      </span>
                    </div>

                    <div
                      role="group"
                      aria-label="预览视口切换"
                      className="hidden shrink-0 items-center rounded-xl border border-[#BFD3EE]/70 bg-[#E5EFFB]/75 p-0.5 sm:flex"
                    >
                      {PREVIEW_VIEWPORTS.map((item) => {
                        const Icon = item.icon;
                        const active = viewport === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setViewport(item.id)}
                            className={`relative inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                              active ? 'text-[#121A2B]' : 'text-[#475569] hover:text-[#121A2B]'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="preview-viewport-pill"
                                transition={SPRING_SNAPPY}
                                className="absolute inset-0 rounded-lg border border-[#BFD3EE]/75 bg-white shadow-xs"
                              />
                            )}
                            <Icon className="relative z-10 size-3.5" />
                            <span className="relative z-10">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-1 justify-end">
                      <button
                        type="button"
                        onClick={() => setPreviewOpen(false)}
                        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-[#BFD3EE]/80 bg-white/80 px-3 text-xs font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8] sm:h-8 sm:min-h-0"
                      >
                        <X className="h-3.5 w-3.5" />
                        退出预览
                      </button>
                    </div>
                  </div>

                  <div
                    className={`pb-safe overscroll-contain-y flex-1 overflow-y-auto px-4 py-6 md:py-10 ${
                      viewport === 'desktop' ? '' : 'tp-stage-bg'
                    }`}
                    style={viewport === 'desktop' ? previewSurfaceStyle : undefined}
                  >
                    {viewport === 'mobile' ? (
                      <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[36px] border-[6px] border-[#152036] bg-[#152036] shadow-[0_28px_70px_-24px_rgba(15,23,42,0.42)]">
                        <div className="flex h-7 items-center justify-center bg-[#152036]">
                          <span aria-hidden="true" className="h-1.5 w-16 rounded-full bg-white/25" />
                        </div>
                        <div
                          className="max-h-[calc(100dvh-10rem)] overflow-y-auto rounded-[28px] px-3 py-5"
                          style={previewSurfaceStyle}
                        >
                          <FormRenderer schema={form} previewMode />
                        </div>
                      </div>
                    ) : viewport === 'tablet' ? (
                      <div
                        className="mx-auto w-full max-w-[768px] overflow-hidden rounded-[28px] border border-[#BFD3EE]/85 p-5 shadow-[0_26px_64px_-24px_rgba(30,64,175,0.22)] md:p-8"
                        style={previewSurfaceStyle}
                      >
                        <FormRenderer schema={form} previewMode />
                      </div>
                    ) : (
                      <div className="mx-auto w-full max-w-3xl">
                        <FormRenderer schema={form} previewMode />
                      </div>
                    )}
                  </div>
                </motion.div>
              </Dialog.Content>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>

      {publishOpen && (
        <Suspense fallback={null}>
          <PublishModal
            form={form}
            justPublished={justPublished}
            onClose={() => {
              setPublishOpen(false);
              setJustPublished(false);
            }}
          />
        </Suspense>
      )}

      {devMode && commandOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            open={commandOpen}
            onOpenChange={setCommandOpen}
            onOpenPreview={() => setPreviewOpen(true)}
            onOpenPublish={() => void publish()}
            onToggleAi={() => setAiOpen(!aiOpen)}
          />
        </Suspense>
      )}

      <ThemeSettingsDrawer />
      <ContextualInspectorDrawer />
      <FeedbackWidget formId={form.id} hidden={aiOpen} />
    </div>
  );
}

export function StudioApp({ view, formId }: { view: 'workspace' | 'studio'; formId?: string }) {
  const { user, initialized, bootstrap } = useAuthStore();

  useEffect(() => {
    if (!initialized) {
      void bootstrap();
    }
  }, [bootstrap, initialized]);

  useEffect(() => {
    if (initialized && !user) {
      useStudioStore.getState().resetForm(null);
    }
  }, [initialized, user]);

  return (
    <TooltipProvider delayDuration={220}>
      {!initialized ? (
        <main className="tp-stage-bg flex min-h-dvh" aria-label="验证登录状态" role="status">
          <StudioSkeleton />
        </main>
      ) : !user ? (
        <AuthPage />
      ) : view === 'studio' && formId ? (
        <StudioShell key={formId} formId={formId} />
      ) : (
        <Suspense
          fallback={
            <main className="tp-stage-bg flex min-h-dvh" aria-label="加载工作区" role="status">
              <StudioSkeleton />
            </main>
          }
        >
          <WorkspaceDashboard />
        </Suspense>
      )}
      <Toaster
        position="bottom-center"
        richColors={false}
        className="!bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:!bottom-4"
        toastOptions={{
          style: {
            background: 'rgba(18, 26, 43, 0.92)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            color: '#FFFFFF',
            border: '1px solid rgba(147, 197, 253, 0.25)',
            borderRadius: '14px',
            fontSize: '12px',
          },
        }}
      />
    </TooltipProvider>
  );
}

export default StudioApp;
