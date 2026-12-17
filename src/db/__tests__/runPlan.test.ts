import { eq } from 'drizzle-orm';

import { cardioSession, profile } from '@/db/schema';
import { runSeed } from '@/db/seed';
import { sessionSegments, totalSeconds } from '@/domain/runPlan';
import { completeRunSession, repeatCurrentWeek, runPlanStatus, startRunPlan } from '@/repositories/runPlan';
import { createTestDb } from '@/test/testDb';

describe('plan de correr (base de datos)', () => {
  it('guarda cada sesión como cardio, avanza o repite y aparece en el estado', async () => {
    const { db } = createTestDb();
    await runSeed(db);
    await startRunPlan(db, [2, 4, 6]);
    let st = await runPlanStatus(db, '2026-12-17');
    expect(st).toMatchObject({ active: true, state: { week: 1, session: 1 }, isRunDayToday: true });

    const segs = sessionSegments(1);
    const r = await completeRunSession(db, { date: '2026-12-17', elapsedS: totalSeconds(segs), segments: segs, advance: true });
    expect(r.kcal).toBeGreaterThan(0);
    const [c] = await db.select().from(cardioSession);
    expect(c).toMatchObject({ type: 'Correr', runPlanKey: 'S1-1', durationMin: Math.round(totalSeconds(segs) / 60) });

    st = await runPlanStatus(db, '2026-12-17');
    expect(st.state).toEqual({ week: 1, session: 2 });
    expect(st.isRunDayToday).toBe(false); // ya hecho hoy
    expect(st.nextDates[0]).toBe('2026-12-19');
    expect(st.doneThisWeek).toBe(1);

    // «Me ha costado»: se guarda pero se repite la sesión.
    await completeRunSession(db, { date: '2026-12-19', elapsedS: 600, segments: segs, advance: false });
    expect((await runPlanStatus(db, '2026-12-19')).state).toEqual({ week: 1, session: 2 });

    await db.update(profile).set({ runPlanWeek: 3, runPlanSession: 3 }).where(eq(profile.id, 1));
    await repeatCurrentWeek(db);
    expect((await runPlanStatus(db, '2026-12-20')).state).toEqual({ week: 3, session: 1 });
  });
});
