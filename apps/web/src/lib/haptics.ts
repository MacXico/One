import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

let hapticsEnabledFlag = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabledFlag = enabled;
}

function canTrigger(): boolean {
  return hapticsEnabledFlag && Capacitor.isNativePlatform();
}

export async function hapticImpact(style: 'LIGHT' | 'MEDIUM' | 'HEAVY' = 'LIGHT'): Promise<void> {
  if (!canTrigger()) return;
  try {
    const map: Record<typeof style, ImpactStyle> = {
      LIGHT: ImpactStyle.Light,
      MEDIUM: ImpactStyle.Medium,
      HEAVY: ImpactStyle.Heavy,
    };
    await Haptics.impact({ style: map[style] });
  } catch {
    // Gracefully ignore unsupported native bridge errors
  }
}

export async function hapticNotify(type: 'SUCCESS' | 'WARNING' | 'ERROR'): Promise<void> {
  if (!canTrigger()) return;
  try {
    const map: Record<typeof type, NotificationType> = {
      SUCCESS: NotificationType.Success,
      WARNING: NotificationType.Warning,
      ERROR: NotificationType.Error,
    };
    await Haptics.notification({ type: map[type] });
  } catch {
    // Gracefully ignore
  }
}

export async function hapticSelection(): Promise<void> {
  if (!canTrigger()) return;
  try {
    await Haptics.selectionStart();
    await Haptics.selectionChanged();
    await Haptics.selectionEnd();
  } catch {
    // Gracefully ignore
  }
}
