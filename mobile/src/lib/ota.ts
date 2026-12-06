import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

export const DEFAULT_RELEASE_URL = 'https://github.com/TPGoFighting/tp-form/releases/latest';

export interface OtaInfo {
  appVersion: string;
  runtimeVersion: string;
  channel: string;
  updateId: string | null;
  shortId: string | null;
  isEmbedded: boolean;
  isEnabled: boolean;
}

export interface RemoteReleaseStatus {
  latestNativeVersion: string;
  releaseUrl: string;
}

export function getOtaInfo(): OtaInfo {
  const appVersion = Constants.expoConfig?.version ?? '1.0.2';
  const configuredRuntime =
    typeof Constants.expoConfig?.runtimeVersion === 'string'
      ? Constants.expoConfig.runtimeVersion
      : appVersion;
  const isNative = Platform.OS === 'ios' || Platform.OS === 'android';
  const isEnabled = isNative && !__DEV__ && Boolean(Updates.isEnabled);
  const updateId = isEnabled && Updates.updateId ? Updates.updateId : null;
  const isEmbedded = !isEnabled || Updates.isEmbeddedLaunch;
  return {
    appVersion,
    runtimeVersion: (isEnabled && Updates.runtimeVersion) || configuredRuntime,
    channel: (isEnabled && Updates.channel) || 'production',
    updateId,
    shortId: updateId && !isEmbedded ? updateId.slice(0, 6) : null,
    isEmbedded,
    isEnabled,
  };
}

export function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da !== db) return da > db ? 1 : -1;
  }
  return 0;
}

export async function fetchNativeReleaseStatus(
  apiBaseUrl: string,
  info: OtaInfo
): Promise<RemoteReleaseStatus | null> {
  if (Platform.OS === 'web') return null;
  const base = apiBaseUrl.replace(/\/+$/, '');
  const query = new URLSearchParams({
    platform: Platform.OS,
    runtimeVersion: info.runtimeVersion,
    channel: info.channel,
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${base}/api/ota/status?${query.toString()}`, {
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<RemoteReleaseStatus>;
    if (typeof data.latestNativeVersion !== 'string') return null;
    return {
      latestNativeVersion: data.latestNativeVersion,
      releaseUrl:
        typeof data.releaseUrl === 'string' && /^https?:\/\//i.test(data.releaseUrl)
          ? data.releaseUrl
          : DEFAULT_RELEASE_URL,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkExpoUpdate() {
  return Updates.checkForUpdateAsync();
}

export async function fetchExpoUpdate() {
  return Updates.fetchUpdateAsync();
}

export async function reloadIntoUpdate() {
  await Updates.reloadAsync();
}
