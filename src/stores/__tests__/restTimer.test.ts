/** Temporizador de descanso con el módulo nativo (APK): delega y se sincroniza con la notificación. */
import { scheduleRestEnd } from '@/services/notifications';

import { RestTimerNative } from '../../../modules/rest-timer';
import { useRestTimer } from '../restTimer';

jest.mock('../../../modules/rest-timer', () => {
  const n: any = { state: null, listener: null };
  n.start = jest.fn((endAt, totalS, label) => {
    n.state = { endAt, totalS, label };
  });
  n.adjust = jest.fn((d) => {
    if (!n.state) return null;
    n.state = { ...n.state, endAt: n.state.endAt + d * 1000, totalS: n.state.totalS + d };
    return n.state;
  });
  n.skip = jest.fn(() => {
    n.state = null;
  });
  n.getState = jest.fn(() => n.state);
  n.addListener = jest.fn((_e, cb) => {
    n.listener = cb;
    return { remove: () => {} };
  });
  return { RestTimerNative: n };
});
jest.mock('@/services/notifications', () => ({ scheduleRestEnd: jest.fn(async () => 'n1'), cancelScheduled: jest.fn() }));

const native = RestTimerNative as any;

describe('temporizador de descanso nativo', () => {
  it('empieza, ajusta y salta a través del módulo (sin notificación de Expo)', () => {
    const t = useRestTimer.getState();
    expect(t.native).toBe(true);
    t.start(90, 'Press banca');
    expect(native.start).toHaveBeenCalledWith(expect.any(Number), 90, 'Press banca');
    expect(scheduleRestEnd).not.toHaveBeenCalled();
    const end = useRestTimer.getState().rest!.endAt;
    useRestTimer.getState().adjust(15);
    expect(useRestTimer.getState().rest!.endAt).toBe(end + 15000);
    useRestTimer.getState().skip();
    expect(native.skip).toHaveBeenCalled();
    expect(useRestTimer.getState().rest).toBeNull();
  });

  it('se sincroniza con los botones de la notificación y con el fin del descanso', () => {
    useRestTimer.getState().start(60, 'Remo');
    // «−15 s» pulsado en la notificación con la app abierta.
    native.listener({ state: { endAt: 123, totalS: 45, label: 'Remo' }, finished: false });
    expect(useRestTimer.getState().rest).toMatchObject({ endAt: 123, totalS: 45 });
    // Fin del descanso (alarma).
    native.listener({ state: null, finished: true });
    expect(useRestTimer.getState().rest).toBeNull();
    // Al volver a la app se lee el estado nativo.
    native.state = { endAt: 999, totalS: 30, label: 'X' };
    useRestTimer.getState().sync();
    expect(useRestTimer.getState().rest).toMatchObject({ endAt: 999 });
  });
});
