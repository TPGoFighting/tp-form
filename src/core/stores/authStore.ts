import { create } from 'zustand';
import type { AuthUser } from '../../shared/schema.ts';
import { api, onApiUnauthorized } from '../api.ts';

interface RegisterPayload {
  email: string;
  password: string;
  name: string;
  workspaceName?: string;
}

interface AuthStore {
  user: AuthUser | null;
  loading: boolean;
  initialized: boolean;
  hasAnyUser: boolean;
  legacyFormCount: number;
  bootstrap: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<{ user: AuthUser; claimedLegacyForms: number }>;
  logout: () => Promise<void>;
  clearUser: () => void;
}

let inflightBootstrap: Promise<void> | null = null;

export const useAuthStore = create<AuthStore>((set, get) => ({
  user: null,
  loading: false,
  initialized: false,
  hasAnyUser: true,
  legacyFormCount: 0,

  async bootstrap() {
    if (inflightBootstrap) return inflightBootstrap;
    set({ loading: true });
    const run = (async () => {
      try {
        const [meRes, statusRes] = await Promise.all([
          api.authMe().catch(() => ({ user: null })),
          api.authStatus().catch(() => ({ hasAnyUser: true, legacyFormCount: 0 })),
        ]);
        set({
          user: meRes.user ?? null,
          hasAnyUser: statusRes.hasAnyUser,
          legacyFormCount: statusRes.legacyFormCount,
          initialized: true,
          loading: false,
        });
      } catch {
        set({
          user: get().user,
          initialized: true,
          loading: false,
        });
      } finally {
        inflightBootstrap = null;
      }
    })();
    inflightBootstrap = run;
    return run;
  },

  async login(email, password) {
    set({ loading: true });
    try {
      const res = await api.authLogin({ email: email.trim(), password });
      set({
        user: res.user,
        hasAnyUser: true,
        initialized: true,
        loading: false,
      });
      return res.user;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  async register(payload) {
    set({ loading: true });
    try {
      const workspaceName = payload.workspaceName?.trim();
      const res = await api.authRegister({
        email: payload.email.trim(),
        password: payload.password,
        name: payload.name.trim(),
        ...(workspaceName ? { workspaceName } : {}),
      });
      set({
        user: res.user,
        hasAnyUser: true,
        legacyFormCount: 0,
        initialized: true,
        loading: false,
      });
      return res;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  async logout() {
    set({ loading: true });
    try {
      await api.authLogout().catch(() => {});
    } finally {
      set({
        user: null,
        initialized: true,
        loading: false,
      });
    }
  },

  clearUser() {
    set((state) => (state.user === null && state.initialized ? state : { user: null, initialized: true, loading: false }));
  },
}));

onApiUnauthorized(() => {
  useAuthStore.getState().clearUser();
});
