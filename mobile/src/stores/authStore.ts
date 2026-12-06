import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { api, ApiError, onApiUnauthorized, type ApiContext } from '../lib/api';
import { readLocal, scopedKey, tokenStorage, writeLocal } from '../lib/storage';
import type { AuthUser } from '../shared/schema';
import { hydrateDevMode, resolveApiBase, useDevModeStore } from './devModeStore';

type LoginInput = Parameters<typeof api.authLogin>[0];
type RegisterInput = Parameters<typeof api.authRegister>[0];

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  endpoint: string;
  hydrated: boolean;
  loading: boolean;
  biometricEnabled: boolean;
  biometricLocked: boolean;
  bootstrap: () => Promise<void>;
  login: (payload: LoginInput) => Promise<AuthUser>;
  register: (payload: RegisterInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  toggleBiometric: (enabled?: boolean) => Promise<boolean>;
  unlockBiometric: () => Promise<boolean>;
}

const biometricKey = (endpoint: string) => scopedKey('biometric', endpoint, '');
let operation = 0;
let bootstrapTask: Promise<void> | null = null;
let writes = Promise.resolve();

function saveToken(endpoint: string, token: string | null, user?: AuthUser) {
  const write = writes.then(() => tokenStorage.set(endpoint, token, user));
  writes = write.catch(() => undefined);
  return write;
}

async function resolveUser(context: ApiContext, cached?: AuthUser) {
  try {
    return (await api.authMe(context)).user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    if (cached && (!(error instanceof ApiError) || error.status >= 500)) return cached;
    throw error;
  }
}

function unlockDevice() {
  return LocalAuthentication.authenticateAsync({
    promptMessage: '登录 TP Form',
    cancelLabel: '取消',
    disableDeviceFallback: true,
  }).then((result) => result.success);
}

export const useAuthStore = create<AuthState>((set, get) => {
  async function signIn(call: (context: ApiContext) => Promise<{ user: AuthUser; token: string }>) {
    await get().bootstrap();
    const id = ++operation;
    const endpoint = resolveApiBase();
    set({ loading: true });
    try {
      const result = await call({ endpoint, token: null });
      if (id !== operation || endpoint !== resolveApiBase()) throw new Error('登录已取消');
      await saveToken(endpoint, result.token, result.user);
      if (id !== operation || endpoint !== resolveApiBase()) throw new Error('登录已取消');
      set({ ...result, endpoint, biometricLocked: false, hydrated: true });
      return result.user;
    } finally {
      if (id === operation) set({ loading: false });
    }
  }

  return {
    user: null,
    token: null,
    endpoint: resolveApiBase(),
    hydrated: false,
    loading: false,
    biometricEnabled: false,
    biometricLocked: false,
    bootstrap: () => {
      if (get().hydrated) return Promise.resolve();
      if (bootstrapTask) return bootstrapTask;
      const id = ++operation;
      const task = (async () => {
        set({ loading: true });
        await hydrateDevMode();
        if (id !== operation) return;
        const endpoint = resolveApiBase();
        try {
          const [session, preferred] = await Promise.all([tokenStorage.getSession(endpoint), readLocal<boolean>(biometricKey(endpoint))]);
          if (id !== operation) return;
          const biometricEnabled = Platform.OS !== 'web' && Boolean(preferred);
          set({ endpoint, biometricEnabled });
          if (!session) return;
          if (biometricEnabled) {
            set({ biometricLocked: true });
            return;
          }
          const user = await resolveUser({ endpoint, token: session.token }, session.user);
          if (id !== operation) return;
          if (user) set({ user, token: session.token });
          else await saveToken(endpoint, null);
        } catch {
          // The welcome route can offer sign-in when the session cannot be restored.
        } finally {
          if (id === operation) set({ loading: false, hydrated: true });
        }
      })();
      bootstrapTask = task;
      void task.finally(() => {
        if (bootstrapTask === task) bootstrapTask = null;
      }).catch(() => undefined);
      return task;
    },
    login: (payload) => signIn((context) => api.authLogin(payload, context)),
    register: (payload) => signIn((context) => api.authRegister(payload, context)),
    logout: async () => {
      const { endpoint, token } = get();
      ++operation;
      bootstrapTask = null;
      set({ user: null, token: null, biometricLocked: false, loading: false, hydrated: true });
      const clear = writes.then(async () => {
        const storedToken = token ?? await tokenStorage.get(endpoint);
        await tokenStorage.set(endpoint, null);
        return storedToken;
      });
      writes = clear.then(() => undefined, () => undefined);
      const storedToken = await clear;
      if (storedToken) await api.authLogout({ endpoint, token: storedToken }).catch(() => undefined);
    },
    toggleBiometric: async (enabled = !get().biometricEnabled) => {
      const { endpoint, user } = get();
      if (Platform.OS === 'web' || !user) return false;
      if (enabled && (!await LocalAuthentication.hasHardwareAsync()
        || !await LocalAuthentication.isEnrolledAsync() || !await unlockDevice())) return false;
      if (get().endpoint !== endpoint || get().user?.id !== user.id) return false;
      await writeLocal(biometricKey(endpoint), enabled);
      if (get().endpoint === endpoint && get().user?.id === user.id) set({ biometricEnabled: enabled });
      return true;
    },
    unlockBiometric: async () => {
      const { endpoint, loading, biometricLocked } = get();
      if (loading || !biometricLocked) return false;
      const id = ++operation;
      set({ loading: true });
      try {
        if (!await unlockDevice() || id !== operation) return false;
        const session = await tokenStorage.getSession(endpoint);
        const user = session ? await resolveUser({ endpoint, token: session.token }, session.user) : null;
        if (id !== operation) return false;
        if (!user) await saveToken(endpoint, null);
        if (id === operation) set({ user, token: user ? session?.token ?? null : null, biometricLocked: false });
        return Boolean(user);
      } finally {
        if (id === operation) set({ loading: false });
      }
    },
  };
});

onApiUnauthorized(({ endpoint, token }) => {
  const state = useAuthStore.getState();
  if (!token || state.endpoint !== endpoint || state.token !== token) return;
  ++operation;
  useAuthStore.setState({ user: null, token: null, loading: false });
  void saveToken(endpoint, null).catch(() => undefined);
});

useDevModeStore.subscribe((state, previous) => {
  const endpoint = resolveApiBase(state);
  const auth = useAuthStore.getState();
  if (!useDevModeStore.persist?.hasHydrated() || endpoint === resolveApiBase(previous)) return;
  ++operation;
  bootstrapTask = null;
  useAuthStore.setState({ endpoint, hydrated: false, user: null, token: null, biometricLocked: false, biometricEnabled: false });
  void auth.bootstrap();
});

export function getWorkspaceSession() {
  const { endpoint, token, user } = useAuthStore.getState();
  return user && token ? { endpoint, token, workspaceId: user.workspaceId, userId: user.id } : null;
}

export type WorkspaceSession = NonNullable<ReturnType<typeof getWorkspaceSession>>;

export function isCurrentSession(session: WorkspaceSession) {
  const current = getWorkspaceSession();
  return current?.endpoint === session.endpoint && current.userId === session.userId && current.token === session.token;
}
