import { AppState } from 'react-native';
import { create } from 'zustand';

import { RestTimerNative, type NativeRestState } from '../../modules/rest-timer';
import { adjustRest } from '@/domain/workout';
import { cancelScheduled, scheduleRestEnd } from '@/services/notifications';

interface Rest {
  endAt: number;
  totalS: number;
  label: string;
  notificationId: string | null;
}

interface RestTimerStore {
  rest: Rest | null;
  /** true si lo gestiona el módulo nativo (APK): notificación fija y alarma exacta. */
  native: boolean;
  start: (seconds: number, label: string) => void;
  adjust: (deltaS: number) => void;
  skip: () => void;
  /** Llamado cuando el descanso llega a 0 con la app abierta. */
  finish: () => void;
  /** Lee el estado del módulo nativo (las acciones de la notificación lo cambian). */
  sync: () => void;
}

/** Reprograma la notificación (Expo Go) y guarda el id solo si sigue siendo el mismo descanso. */
function reschedule(get: () => RestTimerStore, set: (p: Partial<RestTimerStore>) => void, endAt: number, label: string) {
  scheduleRestEnd(endAt, label).then((id) => {
    const cur = get().rest;
    if (cur && cur.endAt === endAt) set({ rest: { ...cur, notificationId: id } });
    else cancelScheduled(id);
  });
}

const fromNative = (s: NativeRestState | null): Rest | null => (s ? { endAt: s.endAt, totalS: s.totalS, label: s.label, notificationId: null } : null);

export const useRestTimer = create<RestTimerStore>((set, get) => ({
  rest: null,
  native: RestTimerNative != null,
  start: (seconds, label) => {
    const endAt = Date.now() + seconds * 1000;
    if (RestTimerNative) {
      try {
        RestTimerNative.start(endAt, seconds, label);
        set({ rest: { endAt, totalS: seconds, label, notificationId: null } });
        return;
      } catch {
        // Si el módulo falla, se usa la notificación normal.
      }
    }
    cancelScheduled(get().rest?.notificationId);
    set({ rest: { endAt, totalS: seconds, label, notificationId: null } });
    reschedule(get, set, endAt, label);
  },
  adjust: (deltaS) => {
    const cur = get().rest;
    if (!cur) return;
    if (RestTimerNative) {
      try {
        set({ rest: fromNative(RestTimerNative.adjust(deltaS)) });
        return;
      } catch {
        // continúa con el modo JS
      }
    }
    cancelScheduled(cur.notificationId);
    const next = adjustRest(cur, deltaS, Date.now());
    if (!next) {
      set({ rest: null });
      return;
    }
    set({ rest: { ...cur, ...next, notificationId: null } });
    reschedule(get, set, next.endAt, cur.label);
  },
  skip: () => {
    if (RestTimerNative) {
      try {
        RestTimerNative.skip();
      } catch {
        // nada
      }
    }
    cancelScheduled(get().rest?.notificationId);
    set({ rest: null });
  },
  // En modo nativo la alarma exacta da el aviso y limpia la notificación; aquí solo se limpia el estado.
  finish: () => set({ rest: null }),
  sync: () => {
    if (!RestTimerNative) return;
    try {
      set({ rest: fromNative(RestTimerNative.getState()) });
    } catch {
      // nada
    }
  },
}));

// Cambios desde la notificación (−15 s, +15 s, Saltar) o fin del descanso, con la app viva.
if (RestTimerNative) {
  try {
    RestTimerNative.addListener('onChange', (e) => useRestTimer.setState({ rest: fromNative(e.state) }));
  } catch {
    // nada
  }
  AppState.addEventListener('change', (st) => {
    if (st === 'active') useRestTimer.getState().sync();
  });
}
