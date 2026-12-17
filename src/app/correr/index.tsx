import { router } from 'expo-router';
import { View } from 'react-native';

import { db } from '@/db/client';
import { formatDateLong } from '@/domain/dates';
import { fmtNum } from '@/domain/format';
import { COOLDOWN_S, fmtClock, RUN_PLAN, SESSIONS_PER_WEEK, WARMUP_S } from '@/domain/runPlan';
import { WEEKDAY_NAMES } from '@/domain/weekPlan';
import { useAsyncQuery } from '@/hooks/useDb';
import { useToday } from '@/hooks/useToday';
import { repeatCurrentWeek, runPlanStatus, setRunDays, setRunPlanActive, setRunWeek, startRunPlan } from '@/repositories/runPlan';
import { useRunTimer } from '@/stores/runTimer';
import { showAlert } from '@/ui/alert';
import { Banner, BigButton, Card, Chip, ListRow, Row, SectionTitle, Screen, Stat, Txt } from '@/ui/components';
import { colors, radius, space } from '@/ui/theme';

const mins = (s: number) => fmtNum(s / 60, 1);

/** Plan para empezar a correr: 10 semanas, 3 días, alternando correr y caminar. */
export default function PlanCorrer() {
  const today = useToday();
  const { data: st } = useAsyncQuery(`run-plan-${today}`, () => runPlanStatus(db, today));
  const running = useRunTimer((s) => s.segments != null);
  const startTimer = useRunTimer((s) => s.start);
  if (!st) return null;
  const w = st.week;

  const start = () => {
    if (running) {
      router.push('/correr/sesion');
      return;
    }
    startTimer(st.segments, st.state.week, st.state.session);
    router.push('/correr/sesion');
  };

  const toggleDay = (d: number) => {
    const next = st.days.includes(d) ? st.days.filter((x) => x !== d) : [...st.days, d];
    if (next.length) setRunDays(db, next);
  };

  return (
    <Screen>
      {!st.active ? (
        <Card>
          <Txt variant="h2">Empieza a correr desde cero</Txt>
          <Txt color={colors.textDim}>
            10 semanas, 3 días a la semana, alternando correr y caminar hasta correr 30 minutos seguidos. Cada sesión empieza con 5 minutos caminando y acaba con 5 de vuelta a la calma. Si una semana te cuesta, repítela.
          </Txt>
          <BigButton title="Empezar el plan" icon="run" onPress={() => startRunPlan(db, st.days)} />
        </Card>
      ) : null}

      <Card style={st.active ? { borderColor: colors.accent, borderWidth: 1 } : undefined}>
        <Txt variant="label" color={colors.accentText}>{`Semana ${st.state.week} · sesión ${st.state.session} de ${SESSIONS_PER_WEEK}`}</Txt>
        <Txt variant="h2">{w.walkS ? `${w.reps} × (corre ${mins(w.runS)} min + camina ${mins(w.walkS)} min)` : `Corre ${mins(w.runS)} min seguidos`}</Txt>
        <Txt variant="small" color={colors.textDim}>
          {w.note}
        </Txt>
        <Row align="flex-start">
          <Stat label="Total" value={fmtClock(st.totalS)} sub="con calentamiento" />
          <Stat label="Corriendo" value={`${mins(st.runS)}`} sub="min" color={colors.accentText} />
          <Stat label="Esta semana" value={`${Math.min(st.doneThisWeek, SESSIONS_PER_WEEK)}/${SESSIONS_PER_WEEK}`} sub="sesiones" />
        </Row>
        {st.active ? <BigButton title={running ? 'Volver a la sesión en curso' : 'Empezar sesión'} icon="play" onPress={start} /> : null}
        {st.active ? (
          <Row gap={space.sm}>
            <BigButton
              title="Repetir semana"
              icon="repeat"
              kind="secondary"
              style={{ flex: 1, paddingHorizontal: space.sm }}
              onPress={() =>
                showAlert('Repetir semana', `Volverás a la sesión 1 de la semana ${st.state.week}.`, [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: 'Repetir', onPress: () => repeatCurrentWeek(db) },
                ])
              }
            />
            <BigButton
              title="Semana anterior"
              icon="arrow-left"
              kind="ghost"
              style={{ flex: 1, paddingHorizontal: space.sm }}
              disabled={st.state.week <= 1}
              onPress={() => setRunWeek(db, st.state.week - 1)}
            />
          </Row>
        ) : null}
      </Card>

      <SectionTitle>Días de correr</SectionTitle>
      <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
        {WEEKDAY_NAMES.map((n, i) => (
          <Chip key={n} label={n.slice(0, 3)} active={st.days.includes(i + 1)} onPress={() => toggleDay(i + 1)} />
        ))}
      </Row>
      <Txt variant="caption" color={colors.textFaint}>
        Mejor en días sin pierna pesada y con un día de descanso entre sesiones. Aparecen en el calendario.
      </Txt>
      {st.active && st.nextDates.length ? (
        <Txt variant="small" color={colors.textDim}>{`Próximas: ${st.nextDates.slice(0, 3).map(formatDateLong).join(' · ')}`}</Txt>
      ) : null}

      <SectionTitle>Las 10 semanas</SectionTitle>
      <View style={{ borderRadius: radius.lg, overflow: 'hidden', gap: 1 }}>
        {RUN_PLAN.map((x) => (
          <ListRow
            key={x.week}
            icon={x.week < st.state.week ? 'check-circle' : x.week === st.state.week ? 'run' : 'circle-outline'}
            title={`Semana ${x.week}${x.week === st.state.week ? ' · ahora' : ''}`}
            subtitle={`${x.walkS ? `${x.reps} × (${mins(x.runS)} min corriendo + ${mins(x.walkS)} min caminando)` : `${mins(x.runS)} min seguidos`} · ${mins(WARMUP_S + COOLDOWN_S)} min de calentamiento y calma`}
          />
        ))}
      </View>

      {st.history.length ? (
        <>
          <SectionTitle>Sesiones hechas</SectionTitle>
          <View style={{ borderRadius: radius.lg, overflow: 'hidden', gap: 1 }}>
            {st.history.slice(0, 12).map((h) => (
              <ListRow
                key={h.id}
                icon="run"
                title={`${h.key?.replace('S', 'Semana ').replace('-', ', sesión ')}`}
                subtitle={`${formatDateLong(h.date)} · ${fmtNum(h.min, 0)} min${h.kcal ? ` · ~${fmtNum(h.kcal, 0)} kcal` : ''}`}
              />
            ))}
          </View>
        </>
      ) : null}

      {st.active ? (
        <BigButton
          title="Pausar el plan"
          icon="pause-circle-outline"
          kind="ghost"
          onPress={() =>
            showAlert('Pausar el plan', 'Dejará de aparecer en Entrenar y en el calendario. Puedes retomarlo donde lo dejaste.', [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Pausar', onPress: () => setRunPlanActive(db, false) },
            ])
          }
        />
      ) : st.state.week > 1 || st.state.session > 1 ? (
        <BigButton title={`Retomar en la semana ${st.state.week}`} icon="play-circle-outline" kind="secondary" onPress={() => setRunPlanActive(db, true)} />
      ) : null}
      <Banner kind="info">Escucha a tu cuerpo: si notas dolor (no solo cansancio), para y repite la semana. Calzado cómodo y superficie blanda al principio.</Banner>
    </Screen>
  );
}
