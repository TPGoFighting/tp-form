import { Suspense, lazy } from 'react';
import { MotionConfig } from 'framer-motion';
import './core/plugins/index.ts';
import { useRoute } from './core/router.ts';
import { StandaloneFormPage } from './components/StandaloneFormPage.tsx';

const StudioApp = lazy(() => import('./components/StudioApp.tsx'));

function StudioFallback() {
  return (
    <main className="tp-stage-bg flex min-h-dvh flex-1 overflow-hidden p-6 md:p-8" aria-label="加载中" role="status">
      <div className="mx-auto w-full max-w-5xl space-y-5">
        <div className="tp-shimmer h-9 w-56 rounded-xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="tp-shimmer h-24 rounded-2xl border border-[#BFD3EE]/60" />
          ))}
        </div>
        <div className="tp-shimmer h-72 rounded-2xl border border-[#BFD3EE]/60" />
      </div>
    </main>
  );
}

export default function App() {
  const route = useRoute();

  return (
    <MotionConfig reducedMotion="user">
      {route.view === 'public' ? (
        <StandaloneFormPage key={route.id} formId={route.id} />
      ) : (
        <Suspense fallback={<StudioFallback />}>
          <StudioApp view={route.view} formId={route.view === 'studio' ? route.id : undefined} />
        </Suspense>
      )}
    </MotionConfig>
  );
}
