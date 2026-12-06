import { useLayoutEffect } from 'react';
import { Redirect, Stack } from 'expo-router';
import { StageBackground } from '@/components/UiPrimitives';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { colors } from '@/theme/tokens';

export default function WorkspaceLayout() {
  const hydrated = useAuthStore((state) => state.hydrated);
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);

  useLayoutEffect(() => {
    if (hydrated && token) void useWorkspaceStore.getState().fetchForms();
  }, [hydrated, token]);

  if (!hydrated) return <StageBackground />;
  if (!user) return <Redirect href="/(auth)/welcome" />;

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.stage } }} />;
}
