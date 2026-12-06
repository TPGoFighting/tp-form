import * as ExpoHaptics from 'expo-haptics';
import { Platform } from 'react-native';

async function safely(effect: () => Promise<void>) {
  if (Platform.OS === 'web') return;
  try {
    await effect();
  } catch {
    // Feedback is optional on devices without a haptic engine.
  }
}

export const selection = () => safely(ExpoHaptics.selectionAsync);
export const light = () => safely(() => ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light));
export const medium = () => safely(() => ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Medium));
export const success = () => safely(() => ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Success));
export const error = () => safely(() => ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Error));
export const haptics = { selection, light, medium, success, error };
