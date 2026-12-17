import { daysSinceByGroup, inferCategory, routineQueue, sessionGroups, suggestSessions } from '../sessionPicker';

const days = [1, 2, 3, 4, 5].map((id, i) => ({ id, sortOrder: i, isOptional: id === 5, name: `Día ${id}` }));
const ids = (q: { id: number }[], n = 6) => q.slice(0, n).map((d) => d.id);

describe('cola de la rutina', () => {
  it('en orden, igual que antes', () => {
    expect(ids(routineQueue(days, [], 4))).toEqual([1, 2, 3, 4, 1, 2]);
    expect(ids(routineQueue(days, [1, 2], 4))).toEqual([3, 4, 1, 2, 3, 4]);
    expect(ids(routineQueue(days, [1, 2, 3, 4], 4))).toEqual([1, 2, 3, 4, 1, 2]);
    expect(ids(routineQueue(days, [1, 2, 3, 4, 5], 5), 5)).toEqual([1, 2, 3, 4, 5]);
  });
  it('si cambias de sesión, la que tocaba queda pendiente y es la siguiente', () => {
    // Tocaba el 1 y se hizo el 3.
    expect(ids(routineQueue(days, [1, 2, 3, 4, 3], 4))).toEqual([1, 2, 4, 1, 2, 3]);
    // Tocaba el 2 y se hizo el 4: queda el 2 y luego el 3.
    expect(ids(routineQueue(days, [1, 4], 4))).toEqual([2, 3, 1, 2, 3, 4]);
  });
  it('sesiones de la biblioteca u otras rutinas no mueven la cola', () => {
    expect(ids(routineQueue(days, [1, 99, 98], 4))).toEqual([2, 3, 4, 1, 2, 3]);
  });
});

describe('músculos y sugerencias', () => {
  const today = '2026-12-17';
  const history = [
    { date: '2026-12-16', primaryMuscles: ['chest'] },
    { date: '2026-12-16', primaryMuscles: ['triceps'] },
    { date: '2026-12-12', primaryMuscles: ['quadriceps'] },
    { date: '2026-12-08', primaryMuscles: ['lats'] },
  ];
  it('días sin entrenar por grupo', () => {
    const rest = daysSinceByGroup(history, today);
    expect(rest.get('pecho')).toBe(1);
    expect(rest.get('pierna')).toBe(5);
    expect(rest.get('espalda')).toBe(9);
    expect(rest.get('hombro')).toBeNull();
  });
  it('sugiere primero lo más descansado y nunca lo de ayer', () => {
    const rest = daysSinceByGroup(history, today);
    const s = [
      { id: 1, name: 'Pecho', groups: sessionGroups([{ primaryMuscles: ['chest'], sets: 10 }, { primaryMuscles: ['triceps'], sets: 6 }]) },
      { id: 2, name: 'Espalda', groups: sessionGroups([{ primaryMuscles: ['lats'], sets: 10 }, { primaryMuscles: ['biceps'], sets: 6 }]) },
      { id: 3, name: 'Pierna', groups: sessionGroups([{ primaryMuscles: ['quadriceps'], sets: 12 }]) },
    ];
    const sug = suggestSessions(s, rest);
    expect(sug.map((x) => x.session.id)).toEqual([2, 3, 1]);
    expect(sug[0].reason).toContain('Espalda: 9 días');
    expect(suggestSessions(s, rest, [2]).map((x) => x.session.id)).toEqual([3, 1]);
  });
  it('deduce el tipo de sesión por sus músculos', () => {
    expect(inferCategory(sessionGroups([{ primaryMuscles: ['quadriceps'], sets: 4 }]))).toBe('pierna');
    expect(inferCategory(sessionGroups([{ primaryMuscles: ['chest'], sets: 4 }, { primaryMuscles: ['triceps'], sets: 3 }]))).toBe('pecho_triceps');
    expect(inferCategory(sessionGroups([{ primaryMuscles: ['biceps'], sets: 3 }, { primaryMuscles: ['triceps'], sets: 3 }]))).toBe('brazos');
  });
});
