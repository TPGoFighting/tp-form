import { create } from 'zustand';
import {
  DEFAULT_RELEASE_URL,
  checkExpoUpdate,
  compareSemver,
  fetchExpoUpdate,
  fetchNativeReleaseStatus,
  getOtaInfo,
  reloadIntoUpdate,
} from '@/lib/ota';
import { DEFAULT_API_URL, useDevModeStore } from '@/stores/devModeStore';

export type OtaStatus = 'idle' | 'checking' | 'downloading' | 'ready' | 'latest' | 'native' | 'error';

const AUTO_CHECK_INTERVAL_MS = 5 * 60 * 1000;

interface OtaState {
  status: OtaStatus;
  nativeVersion: string | null;
  releaseUrl: string;
  lastCheckedAt: number;
  check: (options?: { silent?: boolean }) => Promise<OtaStatus>;
  apply: () => Promise<boolean>;
}

let inFlight: Promise<OtaStatus> | null = null;

export const useOtaStore = create<OtaState>((set, get) => ({
  status: 'idle',
  nativeVersion: null,
  releaseUrl: DEFAULT_RELEASE_URL,
  lastCheckedAt: 0,

  check: async (options) => {
    const silent = Boolean(options?.silent);
    const current = get();
    if (current.status === 'ready') return 'ready';
    if (silent && current.lastCheckedAt > 0 && Date.now() - current.lastCheckedAt < AUTO_CHECK_INTERVAL_MS) {
      return current.status;
    }
    if (inFlight) return inFlight;

    const run = (async (): Promise<OtaStatus> => {
      const info = getOtaInfo();
      const apiBase = useDevModeStore.getState().customApiUrl.trim() || DEFAULT_API_URL;
      if (!silent) set({ status: 'checking' });

      try {
        if (info.isEnabled) {
          const checkResult = await checkExpoUpdate();
          if (checkResult.isAvailable || checkResult.isRollBackToEmbedded) {
            set({ status: 'downloading' });
            const fetched = await fetchExpoUpdate();
            if (fetched.isNew || fetched.isRollBackToEmbedded) {
              set({ status: 'ready', lastCheckedAt: Date.now() });
              return 'ready';
            }
          }
        }

        const remote = await fetchNativeReleaseStatus(apiBase, info);
        if (remote && compareSemver(remote.latestNativeVersion, info.appVersion) > 0) {
          set({
            status: 'native',
            nativeVersion: remote.latestNativeVersion,
            releaseUrl: remote.releaseUrl,
            lastCheckedAt: Date.now(),
          });
          return 'native';
        }

        set({ status: 'latest', nativeVersion: null, lastCheckedAt: Date.now() });
        return 'latest';
      } catch {
        const next: OtaStatus = silent ? get().status : 'error';
        set({ status: next, lastCheckedAt: Date.now() });
        return next;
      } finally {
        inFlight = null;
      }
    })();

    inFlight = run;
    return run;
  },

  apply: async () => {
    const info = getOtaInfo();
    if (!info.isEnabled) return false;
    try {
      await reloadIntoUpdate();
      return true;
    } catch {
      return false;
    }
  },
}));
