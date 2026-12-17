import { sessionSegments } from '@/domain/runPlan';
import { scheduleAlertAt } from '@/services/notifications';

import { elapsedOf, useRunTimer } from '../runTimer';

jest.mock('@/services/notifications', () => ({ scheduleAlertAt: jest.fn(async () => 'id'), cancelScheduled: jest.fn() }));

describe('temporizador de intervalos', () => {
  it('programa un aviso por tramo y respeta pausa y «saltar tramo»', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 17, 18) });
    const segs = sessionSegments(1);
    useRunTimer.getState().start(segs, 1, 1);
    for (let i = 0; i < 100; i++) await Promise.resolve();
    // Un aviso por cada cambio de tramo + el final.
    expect((scheduleAlertAt as jest.Mock).mock.calls.length).toBe(segs.length);

    jest.advanceTimersByTime(100_000);
    expect(Math.round(elapsedOf(useRunTimer.getState()))).toBe(100);
    useRunTimer.getState().pause();
    jest.advanceTimersByTime(60_000);
    expect(Math.round(elapsedOf(useRunTimer.getState()))).toBe(100);
    useRunTimer.getState().resume();
    // Saltar el calentamiento: pasa al minuto 5.
    useRunTimer.getState().skipSegment();
    expect(Math.round(elapsedOf(useRunTimer.getState()))).toBe(300);
    useRunTimer.getState().stop();
    expect(useRunTimer.getState().segments).toBeNull();
    jest.useRealTimers();
  });
});
