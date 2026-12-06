import { create } from 'zustand';

const DEV_MODE_STORAGE_KEY = 'tp_dev_mode';

function readInitialDevMode(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(DEV_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

interface DevModeState {
  devMode: boolean;
  setDevMode: (enabled: boolean) => void;
  toggleDevMode: () => void;
}

export const useDevModeStore = create<DevModeState>((set) => ({
  devMode: readInitialDevMode(),
  setDevMode(enabled) {
    try {
      localStorage.setItem(DEV_MODE_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage failures
    }
    set({ devMode: enabled });
  },
  toggleDevMode() {
    set((prev) => {
      const next = !prev.devMode;
      try {
        localStorage.setItem(DEV_MODE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage failures
      }
      return { devMode: next };
    });
  },
}));

export function useDevMode(): boolean {
  return useDevModeStore((s) => s.devMode);
}
