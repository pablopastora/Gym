/**
 * Copia automática de Android (detección de restauración), checkpoint de la base de
 * datos antes de que Android haga la copia y recordatorio semanal de exportar.
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { SchedulableTriggerInputTypes } from 'expo-notifications';
import { Platform } from 'react-native';

import { db, getExpoDb } from '@/db/client';
import type { Profile } from '@/db/schema';
import { newInstallId, restoreState, type RestoreState } from '@/domain/backupSafety';
import { toExpoWeekday } from '@/domain/calendar';
import { getMeta, META, setMeta } from '@/repositories/meta';

import { REMINDER_CHANNEL } from './reminders';

const KIND = 'backup-reminder';

/**
 * Compara el marcador de instalación (fuera de la copia de Android) con el id guardado
 * en la base de datos (dentro de la copia). Si la base de datos trae id pero no hay
 * marcador, los datos se han restaurado desde la copia de Android.
 */
export async function checkAndroidRestore(): Promise<RestoreState> {
  if (Platform.OS === 'web') return 'normal';
  try {
    const dir = new Directory(Paths.document, 'backup-marker');
    const marker = new File(dir, 'install.txt');
    const state = restoreState({ markerExists: marker.exists, dbInstallId: await getMeta(db, META.installId) });
    if (state !== 'normal') {
      if (state === 'restaurada') {
        await setMeta(db, META.restoredAt, String(Date.now()));
        await setMeta(db, META.restoreNotice, '1');
      }
      const id = newInstallId();
      if (!dir.exists) dir.create({ intermediates: true });
      if (marker.exists) marker.delete();
      marker.create();
      marker.write(id);
      await setMeta(db, META.installId, id);
    }
    return state;
  } catch {
    return 'normal';
  }
}

/** Vuelca el WAL al archivo principal para que la copia de Android sea coherente. */
export async function checkpointDb() {
  if (Platform.OS === 'web') return;
  try {
    await getExpoDb().execAsync('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // base de datos ocupada: se hará en la próxima
  }
}

export async function markExported() {
  await setMeta(db, META.lastExportAt, String(Date.now()));
}

/** (Re)programa el recordatorio semanal de exportar la copia. */
export async function syncBackupReminder(p: Pick<Profile, 'backupReminderWeekday' | 'backupReminderHour'>) {
  if (Platform.OS === 'web') return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of scheduled) if (n.content.data?.kind === KIND) await Notifications.cancelScheduledNotificationAsync(n.identifier);
    if (p.backupReminderWeekday == null) return;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Copia de seguridad semanal',
        body: 'Toca para exportar la copia completa (ZIP) y guardarla en Google Drive.',
        data: { kind: KIND, url: '/ajustes/copia?exportar=1' },
      },
      trigger: {
        type: SchedulableTriggerInputTypes.WEEKLY,
        weekday: toExpoWeekday(p.backupReminderWeekday),
        hour: p.backupReminderHour,
        minute: 0,
        channelId: REMINDER_CHANNEL,
      },
    });
  } catch {
    // sin permiso de notificaciones
  }
}
