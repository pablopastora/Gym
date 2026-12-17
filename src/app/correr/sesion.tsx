import * as Haptics from 'expo-haptics';
import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Vibration, View } from 'react-native';

import { db } from '@/db/client';
import { toISODate } from '@/domain/dates';
import { fmtNum } from '@/domain/format';
import { fmtClock, segmentAt, SEGMENT_LABEL, totalSeconds } from '@/domain/runPlan';
import { useNow } from '@/hooks/useNow';
import { useScreenAwake } from '@/hooks/useScreenAwake';
import { completeRunSession } from '@/repositories/runPlan';
import { ensureNotificationPermission } from '@/services/notifications';
import { elapsedOf, useRunTimer } from '@/stores/runTimer';
import { ActionSheet } from '@/ui/ActionSheet';
import { showAlert } from '@/ui/alert';
import { BigButton, Card, EmptyState, Row, Screen, Txt } from '@/ui/components';
import { colors, radius, space } from '@/ui/theme';

/** Vibración distinta al empezar a correr (larga) o a caminar (dos cortas). */
function cue(kind: string) {
  Vibration.vibrate(kind === 'correr' ? [0, 700] : [0, 250, 150, 250]);
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}

/** Temporizador de intervalos del plan de correr: avisa al cambiar de tramo. */
export default function SesionCorrer() {
  useScreenAwake();
  const t = useRunTimer();
  const now = useNow(500, !!t.segments);
  const lastIndex = useRef<number | null>(null);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    ensureNotificationPermission();
  }, []);

  const segments = t.segments;
  const elapsed = segments ? elapsedOf(t, now) : 0;
  const pos = segments ? segmentAt(segments, elapsed) : null;

  // Aviso al cambiar de tramo con la app abierta (en segundo plano avisan las notificaciones).
  useEffect(() => {
    if (!pos) return;
    if (lastIndex.current != null && pos.index !== lastIndex.current && !pos.done) cue(pos.segment.kind);
    if (pos.done && lastIndex.current !== -1) {
      Vibration.vibrate([0, 400, 200, 400, 200, 600]);
      lastIndex.current = -1;
      setFinishing(true);
      return;
    }
    if (!pos.done) lastIndex.current = pos.index;
  }, [pos?.index, pos?.done]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!segments || !pos) {
    return (
      <Screen>
        <EmptyState icon="run" title="No hay ninguna sesión de correr en curso" text="Empiézala desde el plan de correr." />
        <BigButton title="Ver plan de correr" icon="run" onPress={() => router.replace('/correr')} />
      </Screen>
    );
  }

  const total = totalSeconds(segments);
  const isRun = pos.segment.kind === 'correr';
  const next = segments[pos.index + 1];
  const reps = segments.filter((s) => s.kind === 'correr').length;

  const save = async (advance: boolean) => {
    const res = await completeRunSession(db, { date: toISODate(), elapsedS: Math.min(elapsed, total), segments, advance });
    t.stop();
    router.replace('/correr');
    showAlert(
      res.finished ? '¡Plan completado!' : 'Sesión guardada',
      `${fmtClock(Math.min(elapsed, total))} · ≈ ${fmtNum(res.kcal ?? 0, 0)} kcal (estimación).${advance ? '' : '\nLa próxima vez repetirás esta misma sesión.'}`,
    );
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: `Correr · semana ${t.week}, sesión ${t.session}` }} />
      <Card style={[styles.big, { backgroundColor: isRun ? colors.accent : colors.surface }]}>
        <Txt variant="label" color={isRun ? colors.onAccent : colors.textDim}>
          {pos.segment.rep ? `${SEGMENT_LABEL[pos.segment.kind]} · ${pos.segment.rep} de ${reps}` : SEGMENT_LABEL[pos.segment.kind]}
        </Txt>
        <Txt variant="displayXL" color={isRun ? colors.onAccent : colors.text} style={{ textAlign: 'center' }}>
          {fmtClock(pos.remaining)}
        </Txt>
        <Txt variant="bodyBold" color={isRun ? colors.onAccent : colors.textDim} style={{ textAlign: 'center' }}>
          {t.pausedAt ? 'En pausa' : isRun ? 'Trote suave: debes poder hablar' : 'Camina a paso ligero'}
        </Txt>
      </Card>

      <View style={styles.track}>
        <View style={{ width: `${Math.min(100, (elapsed / total) * 100)}%`, height: '100%', backgroundColor: colors.accent, borderRadius: radius.pill }} />
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt variant="small" color={colors.textDim}>{`Llevas ${fmtClock(elapsed)}`}</Txt>
        <Txt variant="small" color={colors.textDim}>{`Quedan ${fmtClock(pos.totalRemaining)}`}</Txt>
      </Row>
      {next ? (
        <Txt color={colors.textDim}>{`Después: ${SEGMENT_LABEL[next.kind]} ${fmtClock(next.seconds)}`}</Txt>
      ) : null}

      <Row gap={space.sm}>
        {t.pausedAt ? (
          <BigButton title="Reanudar" icon="play" style={{ flex: 1 }} onPress={t.resume} />
        ) : (
          <BigButton title="Pausa" icon="pause" kind="secondary" style={{ flex: 1 }} onPress={t.pause} />
        )}
        <BigButton title="Saltar tramo" icon="skip-next" kind="secondary" style={{ flex: 1 }} onPress={t.skipSegment} />
      </Row>
      <BigButton title="Terminar" icon="flag-checkered" kind="ghost" onPress={() => setFinishing(true)} />
      <Txt variant="caption" color={colors.textFaint}>
        Avisa con vibración al cambiar de tramo: una larga para correr y dos cortas para caminar. Con el móvil bloqueado avisan las notificaciones.
      </Txt>

      <ActionSheet
        visible={finishing}
        title={pos.done ? '¡Sesión completada! ¿Cómo ha ido?' : `Terminar (${fmtClock(elapsed)} de ${fmtClock(total)})`}
        actions={[
          { label: 'Bien: guardar y pasar a la siguiente sesión', icon: 'check', onPress: () => save(true) },
          { label: 'Me ha costado: guardar y repetir esta sesión', icon: 'repeat', onPress: () => save(false) },
          {
            label: 'Descartar sin guardar',
            icon: 'delete-outline',
            destructive: true,
            onPress: () => {
              t.stop();
              router.replace('/correr');
            },
          },
        ]}
        onClose={() => setFinishing(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  big: { alignItems: 'center', paddingVertical: space.xl, gap: space.sm },
  track: { height: 10, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: 'hidden' },
});
