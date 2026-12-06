import { useEffect, type ReactNode } from 'react';
import { Redirect, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppState, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StageBackground, ToastHost } from '@/components/UiPrimitives';
import { useAuthStore } from '@/stores/authStore';
import { hydrateDevMode } from '@/stores/devModeStore';
import { useOtaStore } from '@/stores/otaStore';
import { useToastStore } from '@/stores/toastStore';
import { colors } from '@/theme/tokens';

function StudioSession({ children }: { children: ReactNode }) {
  const hydrated = useAuthStore((state) => state.hydrated);
  const user = useAuthStore((state) => state.user);

  if (!hydrated) return <StageBackground />;
  if (!user) return <Redirect href="/(auth)/welcome" />;
  return <>{children}</>;
}

export default function RootLayout() {
  useEffect(() => {
    void hydrateDevMode();
    void useAuthStore.getState().bootstrap();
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
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.stage } }}
          screenLayout={({ route, children }) => route.name.startsWith('studio/')
            ? <StudioSession>{children}</StudioSession>
            : <>{children}</>}
        />
        <ToastHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
