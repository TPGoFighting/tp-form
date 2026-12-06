import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppState, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastHost } from '@/components/UiPrimitives';
import { onApiUnauthorized } from '@/lib/api';
import { useAiStore } from '@/stores/aiStore';
import { useAuthStore } from '@/stores/authStore';
import { hydrateDevMode, resolveApiBase, useDevModeStore } from '@/stores/devModeStore';
import { useEditorStore } from '@/stores/editorStore';
import { useOtaStore } from '@/stores/otaStore';
import { useToastStore } from '@/stores/toastStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { colors } from '@/theme/tokens';

function resetSessionStores() {
  useEditorStore.getState().reset();
  useWorkspaceStore.getState().reset();
  useAiStore.getState().reset();
}

export default function RootLayout() {
  useEffect(() => {
    const unsubUnauthorized = onApiUnauthorized((context) => {
      useAuthStore.getState().handleUnauthorized(context);
    });
    const unsubAuth = useAuthStore.subscribe((state, previous) => {
      if (state.token !== previous.token || state.endpoint !== previous.endpoint) {
        resetSessionStores();
      }
    });
    const unsubDevMode = useDevModeStore.subscribe((state, previous) => {
      if (!state.devMode && useAiStore.getState().customLlm) {
        useAiStore.getState().setCustomLlm(null);
      }
      const endpoint = resolveApiBase(state);
      if (useDevModeStore.persist?.hasHydrated() && endpoint !== resolveApiBase(previous)) {
        useAuthStore.getState().switchEndpoint(endpoint);
      }
    });
    void hydrateDevMode();
    void useAuthStore.getState().bootstrap();
    return () => {
      unsubUnauthorized();
      unsubAuth();
      unsubDevMode();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' || __DEV__) return;
    let notified = false;
    const runCheck = () => {
      void useOtaStore.getState().check({ silent: true }).then((status) => {
        if (status === 'ready' && !notified) {
          notified = true;
          useToastStore.getState().show('更新已下载，可在设置重启生效', 'success');
        }
      });
    };
    const timer = setTimeout(runCheck, 1500);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') runCheck();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.stage } }} />
        <ToastHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
