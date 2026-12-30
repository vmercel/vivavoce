import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { usePreferencesStore } from '../stores/preferencesStore';

function canTriggerHaptics(): boolean {
  if (Platform.OS === 'web') {
    return false;
  }
  return usePreferencesStore.getState().hapticsEnabled;
}

function safeFire(fn: () => Promise<void>): void {
  if (!canTriggerHaptics()) {
    return;
  }
  try {
    void fn().catch(() => {
      // Ignore unsupported hardware or simulator haptic errors
    });
  } catch {
    // No-op on unsupported environments
  }
}

export const haptics = {
  tick(): void {
    safeFire(() => Haptics.selectionAsync());
  },

  swipeSnap(): void {
    safeFire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
  },

  micStart(): void {
    safeFire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
  },

  micStop(): void {
    safeFire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  },

  scoreTick(): void {
    safeFire(() => Haptics.selectionAsync());
  },

  rankSlam(): void {
    safeFire(async () => {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    });
  },

  errorShake(): void {
    safeFire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
  },

  buttonPress(): void {
    safeFire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  },
} as const;
