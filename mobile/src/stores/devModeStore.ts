import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const DEFAULT_API_URL = 'https://form.tpgofighting.top';
export const DEV_API_URL_KEY = 'tp_mobile_dev_api_url';

interface DevModeState {
  devMode: boolean;
  customApiUrl: string;
  setDevMode: (enabled: boolean) => void;
  setCustomApiUrl: (url: string) => void;
}

export const useDevModeStore = create<DevModeState>()(persist(
  (set) => ({
    devMode: false,
    customApiUrl: '',
    setDevMode: (devMode) => set({ devMode }),
    setCustomApiUrl: (customApiUrl) => set({ customApiUrl: customApiUrl.trim() }),
  }),
  {
    name: DEV_API_URL_KEY,
    storage: createJSONStorage(() => AsyncStorage),
    partialize: ({ devMode, customApiUrl }) => ({ devMode, customApiUrl }),
    skipHydration: true,
  },
));

let hydration: Promise<void> | undefined;
export function hydrateDevMode() {
  return hydration ??= Promise.resolve(useDevModeStore.persist?.rehydrate());
}

export function resolveApiBase({ devMode, customApiUrl }: Pick<DevModeState, 'devMode' | 'customApiUrl'> = useDevModeStore.getState()) {
  if (devMode && customApiUrl) {
    try {
      const url = new URL(customApiUrl);
      if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash) {
        return url.href.replace(/\/+$/, '');
      }
    } catch {
      // An unfinished endpoint in Settings leaves the default active.
    }
  }
  return DEFAULT_API_URL;
}
