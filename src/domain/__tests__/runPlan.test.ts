import {
  advanceRunPlan,
  defaultRunDays,
  nextRunDates,
  repeatRunWeek,
  RUN_PLAN,
  runSeconds,
  segmentAt,
  segmentStarts,
  sessionSegments,
  totalSeconds,
} from '../runPlan';

describe('plan de correr desde cero', () => {
  it('progresión gradual: más tiempo corriendo cada semana, hasta 30 min seguidos', () => {
    const runs = RUN_PLAN.map((w) => w.reps * w.runS);
    for (let i = 1; i < runs.length; i++) expect(runs[i]).toBeGreaterThan(runs[i - 1]);
    expect(RUN_PLAN.at(-1)).toMatchObject({ reps: 1, runS: 1800, walkS: 0 });
  });
  it('sesión de la semana 1: calentamiento, 8 bloques alternos y vuelta a la calma', () => {
    const s = sessionSegments(1);
    expect(s[0]).toEqual({ kind: 'calentamiento', seconds: 300 });
    expect(s.at(-1)).toEqual({ kind: 'vuelta_calma', seconds: 300 });
    expect(s.filter((x) => x.kind === 'correr')).toHaveLength(8);
    expect(s.filter((x) => x.kind === 'caminar')).toHaveLength(7);
    expect(runSeconds(s)).toBe(480);
    expect(totalSeconds(s)).toBe(600 + 480 + 7 * 90);
  });
  it('tramo actual y aviso en cada cambio', () => {
    const s = sessionSegments(1);
    expect(segmentAt(s, 0)).toMatchObject({ index: 0, remaining: 300 });
    expect(segmentAt(s, 300).segment).toMatchObject({ kind: 'correr', rep: 1 });
    expect(segmentAt(s, 370)).toMatchObject({ remaining: 80 }); // caminando: 360-450
    expect(segmentAt(s, totalSeconds(s)).done).toBe(true);
    expect(segmentStarts(s).slice(0, 3)).toEqual([0, 300, 360]);
  });
  it('avanza 3 sesiones por semana, permite repetir la semana y termina', () => {
    expect(advanceRunPlan({ week: 1, session: 1 })).toMatchObject({ week: 1, session: 2 });
    expect(advanceRunPlan({ week: 1, session: 3 })).toMatchObject({ week: 2, session: 1 });
    expect(advanceRunPlan({ week: 10, session: 3 })).toMatchObject({ finished: true });
    expect(repeatRunWeek({ week: 4, session: 3 })).toEqual({ week: 4, session: 1 });
  });
  it('días por defecto sin pisar los de fuerza y fechas para el calendario', () => {
    expect(defaultRunDays([1, 2, 4, 5])).toEqual([3, 6, 7]);
    expect(defaultRunDays([1, 2, 3, 4, 5, 6, 7])).toEqual([2, 4, 6]);
    // 2026-12-17 es jueves.
    expect(nextRunDates('2026-12-17', [2, 4, 6], 3)).toEqual(['2026-12-17', '2026-12-19', '2026-12-22']);
  });
});
