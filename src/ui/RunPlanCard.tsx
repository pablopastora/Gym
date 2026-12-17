import { router } from 'expo-router';

import { db } from '@/db/client';
import { fmtNum } from '@/domain/format';
import { useAsyncQuery } from '@/hooks/useDb';
import { useToday } from '@/hooks/useToday';
import { runPlanStatus } from '@/repositories/runPlan';
import { useRunTimer } from '@/stores/runTimer';

import { BigButton, Card, ListRow, Txt } from './components';
import { colors } from './theme';

/**
 * Plan de correr: en Entrenar siempre (para empezarlo o seguirlo); en Inicio solo los
 * días que toca correr (`onlyRunDay`).
 */
export function RunPlanCard({ onlyRunDay = false }: { onlyRunDay?: boolean }) {
  const today = useToday();
  const { data: st } = useAsyncQuery(`run-card-${today}`, () => runPlanStatus(db, today));
  const running = useRunTimer((s) => s.segments != null);
  const startTimer = useRunTimer((s) => s.start);
  if (!st) return null;
  if (onlyRunDay && !st.isRunDayToday && !running) return null;
  if (!st.active && !running) {
    return onlyRunDay ? null : <ListRow icon="run" title="Empieza a correr desde cero" subtitle="Plan de 10 semanas, 3 días, alternando correr y caminar" onPress={() => router.push('/correr')} />;
  }
  const w = st.week;
  return (
    <Card onPress={() => router.push('/correr')}>
      <Txt variant="label" color={colors.accentText}>
        {st.isRunDayToday ? 'Hoy toca correr' : 'Plan de correr'}
      </Txt>
      <Txt variant="h3">{`Semana ${st.state.week} · sesión ${st.state.session}`}</Txt>
      <Txt variant="small" color={colors.textDim}>
        {w.walkS ? `${w.reps} × (corre ${fmtNum(w.runS / 60, 1)} min + camina ${fmtNum(w.walkS / 60, 1)} min) · ~${Math.round(st.totalS / 60)} min` : `${fmtNum(w.runS / 60, 0)} min seguidos · ~${Math.round(st.totalS / 60)} min`}
      </Txt>
      {st.isRunDayToday || running ? (
        <BigButton
          title={running ? 'Volver a la sesión' : 'Empezar a correr'}
          icon="run"
          onPress={() => {
            if (!running) startTimer(st.segments, st.state.week, st.state.session);
            router.push('/correr/sesion');
          }}
        />
      ) : null}
    </Card>
  );
}
