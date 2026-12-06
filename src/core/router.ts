import { useSyncExternalStore } from 'react';

type Route = { view: 'workspace' } | { view: 'studio' | 'public'; id: string };
const routeChange = 'tp:navigate';

const getPath = () => window.location.pathname;

function subscribe(listener: () => void) {
  window.addEventListener('popstate', listener);
  window.addEventListener(routeChange, listener);
  return () => {
    window.removeEventListener('popstate', listener);
    window.removeEventListener(routeChange, listener);
  };
}

export function navigate(path: string) {
  const current = window.location.pathname + window.location.search;
  if (path !== current) {
    window.history.pushState(null, '', path);
    window.dispatchEvent(new Event(routeChange));
  }
}

export const studioPath = (id: string) => '/studio/' + encodeURIComponent(id);
export const publicFormPath = (id: string) => '/f/' + encodeURIComponent(id);

export function matchRoute(path: string): Route {
  const match = /^\/(studio|f)\/([^/]+)\/?$/.exec(path);
  if (match) {
    try {
      return { view: match[1] === 'studio' ? 'studio' : 'public', id: decodeURIComponent(match[2]) };
    } catch {
      return { view: 'workspace' };
    }
  }
  return { view: 'workspace' };
}

export function useRoute() {
  return matchRoute(useSyncExternalStore(subscribe, getPath));
}
