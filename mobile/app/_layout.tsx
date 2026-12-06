import { useEffect, type ReactNode } from 'react';
import { Redirect, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StageBackground, ToastHost } from '@/components/UiPrimitives';
import { useAuthStore } from '@/stores/authStore';
import { hydrateDevMode } from '@/stores/devModeStore';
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
