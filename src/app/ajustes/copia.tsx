import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { db } from '@/db/client';
import { ANDROID_BACKUP_HELP, exportReminderText } from '@/domain/backupSafety';
import { WEEKDAY_NAMES } from '@/domain/weekPlan';
import { useAsyncQuery, useProfile } from '@/hooks/useDb';
import { getMeta, META } from '@/repositories/meta';
import { updateProfile } from '@/repositories/profile';
import { syncBackupReminder } from '@/services/backupSafety';
import { ensureNotificationPermission } from '@/services/notifications';

import { formatDateLong, toISODate } from '@/domain/dates';
import {
  applyImport,
  exportBackup,
  exportCsv,
  listAutoBackups,
  pickBackup,
  restoreAutoBackup,
} from '@/services/backup';
import { showAlert } from '@/ui/alert';
import { Banner, BigButton, Card, Chip, ListRow, Row, SectionTitle, Screen, Txt } from '@/ui/components';
import { colors, radius, space } from '@/ui/theme';

const HOURS = [9, 13, 18, 20, 22];

export default function Copia() {
  const { exportar } = useLocalSearchParams<{ exportar?: string }>();
  const p = useProfile();
  const { data: meta } = useAsyncQuery('backup-meta', async () => ({
    lastExportAt: Number((await getMeta(db, META.lastExportAt)) ?? 0) || null,
    restoredAt: Number((await getMeta(db, META.restoredAt)) ?? 0) || null,
  }));
  const [busy, setBusy] = useState<string | null>(null);
  const [autos, setAutos] = useState(() => (Platform.OS === 'web' ? [] : listAutoBackups()));

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      showAlert('No se pudo completar', (e as Error).message);
    } finally {
      setBusy(null);
      if (Platform.OS !== 'web') setAutos(listAutoBackups());
    }
  };

  const importFlow = () =>
    run('import', async () => {
      const p = await pickBackup();
      if (!p) return;
      const s = p.summary;
      const date = formatDateLong(toISODate(new Date(s.exportedAt)));
      showAlert(
        'Restaurar copia',
        `Copia del ${date}: ${s.workouts} entrenos (${s.sets} series), ${s.weights} pesos, ${s.measurements} medidas, ${s.photos} fotos, ${s.routines} rutinas y ${s.customExercises} ejercicios propios.\n\nSe SUSTITUIRÁN todos los datos actuales. Antes se guarda una copia automática para poder deshacer.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Sustituir',
            style: 'destructive',
            onPress: () =>
              run('import', async () => {
                await applyImport(p);
                showAlert('Copia restaurada', 'Tus datos se han sustituido por los de la copia.');
              }),
          },
        ],
      );
    });

  if (Platform.OS === 'web') {
    return (
      <Screen>
        <Banner kind="info">La copia de seguridad solo está disponible en el móvil.</Banner>
      </Screen>
    );
  }

  return (
    <Screen>
      <Txt color={colors.textDim}>
        Todo se guarda solo en este móvil. Haz una copia de vez en cuando y guárdala en Google Drive, el correo o tu
        ordenador. Si cambias de móvil o reinstalas la app, la restauras aquí.
      </Txt>

      {exportar ? (
        <Card style={{ borderColor: colors.accent, borderWidth: 1 }}>
          <Txt variant="label" color={colors.accentText}>
            Copia semanal
          </Txt>
          <Txt>{exportReminderText(meta?.lastExportAt ?? null)}</Txt>
          <Txt variant="small" color={colors.textDim}>
            Pulsa el botón y, en el menú de compartir, elige «Drive» (Guardar en Drive).
          </Txt>
          <BigButton title="Exportar copia completa (ZIP)" icon="google-drive" loading={busy === 'zip'} disabled={!!busy} onPress={() => run('zip', () => exportBackup(true))} />
        </Card>
      ) : null}

      <SectionTitle>Exportar</SectionTitle>
      <Card>
        <Txt variant="small" color={colors.textDim}>
          {exportReminderText(meta?.lastExportAt ?? null)}
        </Txt>
        <BigButton title="Copia completa con fotos (ZIP)" icon="folder-zip-outline" loading={busy === 'zip'} disabled={!!busy} onPress={() => run('zip', () => exportBackup(true))} />
        <BigButton title="Solo datos (JSON)" icon="code-json" kind="secondary" loading={busy === 'json'} disabled={!!busy} onPress={() => run('json', () => exportBackup(false))} />
        <BigButton title="Exportar a CSV (Excel)" icon="file-delimited-outline" kind="secondary" loading={busy === 'csv'} disabled={!!busy} onPress={() => run('csv', exportCsv)} />
        <Txt variant="caption" color={colors.textFaint}>
          El CSV usa «;» como separador y coma decimal (Excel y Google Sheets en español). Incluye series, entrenos, peso,
          medidas y cardio. Sirve para analizar tus datos, no para restaurarlos.
        </Txt>
      </Card>

      <SectionTitle>Recordatorio semanal</SectionTitle>
      <Card>
        <Txt variant="small" color={colors.textDim}>
          Una notificación a la semana para exportar la copia completa y guardarla en Google Drive.
        </Txt>
        <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
          <Chip
            label="Desactivado"
            active={p?.backupReminderWeekday == null}
            onPress={async () => {
              await updateProfile(db, { backupReminderWeekday: null });
              await syncBackupReminder({ backupReminderWeekday: null, backupReminderHour: p?.backupReminderHour ?? 20 });
            }}
          />
          {WEEKDAY_NAMES.map((name, i) => (
            <Chip
              key={name}
              label={name.slice(0, 3)}
              active={p?.backupReminderWeekday === i + 1}
              onPress={async () => {
                await ensureNotificationPermission();
                await updateProfile(db, { backupReminderWeekday: i + 1 });
                await syncBackupReminder({ backupReminderWeekday: i + 1, backupReminderHour: p?.backupReminderHour ?? 20 });
              }}
            />
          ))}
        </Row>
        {p?.backupReminderWeekday != null ? (
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            {HOURS.map((h) => (
              <Chip
                key={h}
                label={`${h}:00`}
                active={p.backupReminderHour === h}
                onPress={async () => {
                  await updateProfile(db, { backupReminderHour: h });
                  await syncBackupReminder({ backupReminderWeekday: p.backupReminderWeekday, backupReminderHour: h });
                }}
              />
            ))}
          </Row>
        ) : null}
      </Card>

      <SectionTitle>Copia automática de Android</SectionTitle>
      <Card>
        <Txt variant="bodyBold">Activada para los datos de la app</Txt>
        <Txt variant="small" color={colors.textDim}>
          {ANDROID_BACKUP_HELP}
        </Txt>
        {meta?.restoredAt ? (
          <Banner kind="ok">{`Restauración verificada: el ${formatDateLong(toISODate(new Date(meta.restoredAt)))} la app arrancó con los datos de la copia de Android.`}</Banner>
        ) : (
          <Txt variant="caption" color={colors.textFaint}>
            Cuando reinstales la app o cambies de móvil, aquí verás si los datos se han restaurado desde la copia de Android.
          </Txt>
        )}
      </Card>

      <SectionTitle>Importar</SectionTitle>
      <Card>
        <BigButton title="Restaurar desde archivo" icon="database-import-outline" kind="secondary" loading={busy === 'import'} disabled={!!busy} onPress={importFlow} />
        <Txt variant="caption" color={colors.textFaint}>
          Acepta el ZIP (con fotos) o el JSON. Los datos actuales se sustituyen por los de la copia.
        </Txt>
      </Card>

      <SectionTitle>Copias automáticas</SectionTitle>
      {autos.length ? (
        <View style={{ borderRadius: radius.lg, overflow: 'hidden', gap: 1 }}>
          {autos.map((a) => (
            <ListRow
              key={a.name}
              icon="backup-restore"
              title={`Antes de importar · ${formatDateLong(toISODate(a.date))}`}
              subtitle={`${a.date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · toca para volver a este estado`}
              onPress={() =>
                showAlert('Deshacer importación', 'Se sustituirán los datos actuales por los de esta copia automática.', [
                  { text: 'Cancelar', style: 'cancel' },
                  {
                    text: 'Restaurar',
                    style: 'destructive',
                    onPress: () =>
                      run('auto', async () => {
                        await restoreAutoBackup(a.name);
                        showAlert('Hecho', 'Se han recuperado los datos anteriores a la importación.');
                      }),
                  },
                ])
              }
            />
          ))}
        </View>
      ) : (
        <Txt variant="small" color={colors.textDim} style={{ marginBottom: space.md }}>
          Se crean al importar una copia (se guardan las 3 últimas).
        </Txt>
      )}
    </Screen>
  );
}
