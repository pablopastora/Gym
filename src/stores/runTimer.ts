import { create } from 'zustand';

import { segmentAt, segmentStarts, SEGMENT_LABEL, totalSeconds, type Segment } from '@/domain/runPlan';
import { cancelScheduled, scheduleAlertAt } from '@/services/notifications';

interface RunTimerState {
  segments: Segment[] | null;
  week: number;
  session: number;
  startedAt: number;
  /** ms en pausa acumulados (y desplazamientos por «saltar tramo»). */
  pausedMs: number;
  pausedAt: number | null;
  notificationIds: string[];
  start: (segments: Segment[], week: number, session: number) => void;
  pause: () => void;
  resume: () => void;
  skipSegment: () => void;
  stop: () => void;
}

/** Segundos transcurridos de la sesión. */
export function elapsedOf(s: Pick<RunTimerState, 'startedAt' | 'pausedMs' | 'pausedAt'>, now = Date.now()): number {
  return Math.max(0, ((s.pausedAt ?? now) - s.startedAt - s.pausedMs) / 1000);
}

/** Programa un aviso (sonido y vibración) al empezar cada tramo, para el móvil bloqueado. */
async function scheduleTransitions(segments: Segment[], originMs: number): Promise<string[]> {
  const starts = segmentStarts(segments);
  const ids: string[] = [];
  for (let i = 1; i < segments.length; i++) {
    const seg = segments[i];
    const body = seg.kind === 'correr' || seg.kind === 'caminar' ? `${Math.round(seg.seconds / 60 * 10) / 10} min${seg.rep ? ` · bloque ${seg.rep}` : ''}` : `${Math.round(seg.seconds / 60)} min`;
    const id = await scheduleAlertAt(originMs + starts[i] * 1000, SEGMENT_LABEL[seg.kind], body);
    if (id) ids.push(id);
  }
  const end = await scheduleAlertAt(originMs + totalSeconds(segments) * 1000, '¡Sesión completada!', 'Abre la app para guardarla.');
  if (end) ids.push(end);
  return ids;
}

function cancelAll(ids: string[]) {
  for (const id of ids) cancelScheduled(id);
}

export const useRunTimer = create<RunTimerState>((set, get) => {
  const reschedule = async () => {
    const s = get();
    cancelAll(s.notificationIds);
    set({ notificationIds: [] });
    if (!s.segments || s.pausedAt) return;
    const ids = await scheduleTransitions(s.segments, s.startedAt + s.pausedMs);
    // Si mientras tanto se pausó o terminó, se cancelan.
    const now = get();
    if (now.segments && !now.pausedAt) set({ notificationIds: ids });
    else cancelAll(ids);
  };
  return {
    segments: null,
    week: 1,
    session: 1,
    startedAt: 0,
    pausedMs: 0,
    pausedAt: null,
    notificationIds: [],
    start: (segments, week, session) => {
      cancelAll(get().notificationIds);
      set({ segments, week, session, startedAt: Date.now(), pausedMs: 0, pausedAt: null, notificationIds: [] });
      reschedule();
    },
    pause: () => {
      if (get().pausedAt) return;
      set({ pausedAt: Date.now() });
      reschedule();
    },
    resume: () => {
      const s = get();
      if (!s.pausedAt) return;
      set({ pausedMs: s.pausedMs + (Date.now() - s.pausedAt), pausedAt: null });
      reschedule();
    },
    skipSegment: () => {
      const s = get();
      if (!s.segments) return;
      const pos = segmentAt(s.segments, elapsedOf(s));
      if (pos.done) return;
      // Adelanta el reloj hasta el inicio del siguiente tramo.
      set({ pausedMs: s.pausedMs - pos.remaining * 1000 });
      reschedule();
    },
    stop: () => {
      cancelAll(get().notificationIds);
      set({ segments: null, notificationIds: [], pausedAt: null });
    },
  };
});
