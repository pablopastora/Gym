/**
 * Temporizador de descanso nativo (Android, solo en el APK). En Expo Go o en web el
 * módulo no existe: `RestTimerNative` es null y la app usa las notificaciones de
 * expo-notifications como antes.
 */
import { requireOptionalNativeModule, type EventSubscription } from 'expo';

export interface NativeRestState {
  endAt: number;
  totalS: number;
  label: string;
}

export interface NativeRestStatus {
  sdk: number;
  notifications: boolean;
  exactAlarms: boolean;
  fullScreen: boolean;
  batteryUnrestricted: boolean;
  /** null = el sistema no admite Live Updates (Android < 16). */
  liveUpdates: boolean | null;
}

export type SettingsTarget = 'notifications' | 'exactAlarms' | 'fullScreen' | 'battery';

interface RestTimerModule {
  start(endAt: number, totalS: number, label: string): void;
  adjust(deltaS: number): NativeRestState | null;
  skip(): void;
  getState(): NativeRestState | null;
  testAlert(): void;
  status(): NativeRestStatus;
  openSettings(which: SettingsTarget): void;
  addListener(event: 'onChange', cb: (e: { state: NativeRestState | null; finished: boolean }) => void): EventSubscription;
}

export const RestTimerNative = requireOptionalNativeModule<RestTimerModule>('RestTimer');
