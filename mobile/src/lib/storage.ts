import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { AuthUser } from '../shared/schema';

function keyPart(value: string) {
  return Array.from(value, (character) => character.codePointAt(0)!.toString(16)).join('-');
}

type StoredSession = { token: string; user?: AuthUser };
const webSessions = new Map<string, StoredSession | null>();

function decodeSession(record: string | null): StoredSession | null {
  if (!record) return null;
  if (record[0] !== '{') return { token: record };
  try {
    const parsed = JSON.parse(record) as StoredSession;
    return typeof parsed.token === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

async function getSession(endpoint: string): Promise<StoredSession | null> {
  const key = `tp_mobile_token_${keyPart(endpoint)}`;
  if (Platform.OS !== 'web') return decodeSession(await SecureStore.getItemAsync(key));
  if (!webSessions.has(key)) {
    try {
      const session = decodeSession(await AsyncStorage.getItem(key));
      if (!webSessions.has(key)) webSessions.set(key, session);
    } catch {
      // Restricted browser storage can still keep a session in memory.
    }
  }
  return webSessions.get(key) ?? null;
}

export const tokenStorage = {
  getSession,
  async get(endpoint: string) {
    return (await getSession(endpoint))?.token ?? null;
  },
  async set(endpoint: string, token: string | null, user?: AuthUser) {
    const key = `tp_mobile_token_${keyPart(endpoint)}`;
    const session = token ? { token, user } : null;
    if (Platform.OS !== 'web') {
      return session ? SecureStore.setItemAsync(key, JSON.stringify(session)) : SecureStore.deleteItemAsync(key);
    }
    webSessions.set(key, session);
    try {
      if (session) await AsyncStorage.setItem(key, JSON.stringify(session));
      else await AsyncStorage.removeItem(key);
    } catch {
      // The in-memory session remains usable.
    }
  },
};

export function scopedKey(kind: string, endpoint: string, workspaceId: string, id?: string) {
  return ['tp_mobile', kind, endpoint, workspaceId, id].filter(Boolean).map((part) => encodeURIComponent(part!)).join(':');
}

export async function readLocal<T>(key: string): Promise<T | null> {
  try {
    const value = await AsyncStorage.getItem(key);
    return value === null ? null : JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: unknown): Promise<void> {
  return AsyncStorage.setItem(key, JSON.stringify(value));
}

export function removeLocal(key: string): Promise<void> {
  return AsyncStorage.removeItem(key);
}
