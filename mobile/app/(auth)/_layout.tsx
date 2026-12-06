import { Redirect, Stack } from 'expo-router';
import { StageBackground } from '@/components/UiPrimitives';
import { useAuthStore } from '@/stores/authStore';
import { colors } from '@/theme/tokens';

export default function AuthLayout() {
  const hydrated = useAuthStore((state) => state.hydrated);
  const user = useAuthStore((state) => state.user);

  if (!hydrated) return <StageBackground />;
  if (user) return <Redirect href="/(app)" />;

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.stage } }} />;
}
