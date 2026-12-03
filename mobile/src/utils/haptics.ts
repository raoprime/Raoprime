import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

let hapticsEnabledState = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabledState = enabled;
}

export function getHapticsEnabled(): boolean {
  return hapticsEnabledState;
}

export function triggerSelectionHaptic(): void {
  if (Platform.OS === 'web' || !hapticsEnabledState) return;
  Haptics.selectionAsync().catch(() => {});
}

export function triggerImpactHaptic(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light,
): void {
  if (Platform.OS === 'web' || !hapticsEnabledState) return;
  Haptics.impactAsync(style).catch(() => {});
}

export function triggerSuccessHaptic(): void {
  if (Platform.OS === 'web' || !hapticsEnabledState) return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
