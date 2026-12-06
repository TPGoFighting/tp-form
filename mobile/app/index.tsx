import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { StageBackground } from '@/components/UiPrimitives';
import { brandImages } from '@/lib/assets';
import { useAuthStore } from '@/stores/authStore';

export default function Index() {
  const hydrated = useAuthStore((state) => state.hydrated);
  const user = useAuthStore((state) => state.user);

  if (hydrated) return <Redirect href={user ? '/(app)' : '/(auth)/welcome'} />;

  return (
    <StageBackground>
      <View style={styles.center}>
        <Image source={brandImages.appIcon} style={styles.icon} accessibilityLabel="TP Form" />
      </View>
    </StageBackground>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 82, height: 82, borderRadius: 22 },
});
