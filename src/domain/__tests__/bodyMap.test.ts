import { exerciseHighlights, neglectedSlugs, slugsOf, weeklySlugSets } from '../bodyMap';

describe('figura del cuerpo', () => {
  it('distingue cuádriceps, isquios, glúteo y gemelo', () => {
    expect(slugsOf(['quadriceps', 'hamstrings', 'glutes', 'calves'])).toEqual(['quadriceps', 'hamstring', 'gluteal', 'calves']);
    expect(slugsOf(['lats', 'middle back'])).toEqual(['upper-back', 'trapezius']);
  });
  it('principal en fuerte y secundarios en suave, sin repetir', () => {
    const h = exerciseHighlights(['quadriceps'], ['glutes', 'hamstrings', 'quadriceps']);
    expect(h).toEqual([
      { slug: 'quadriceps', level: 'principal' },
      { slug: 'gluteal', level: 'secundario' },
      { slug: 'hamstring', level: 'secundario' },
    ]);
  });
});

describe('mapa semanal', () => {
  const week = weeklySlugSets([
    { primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'shoulders'], sets: 10 },
    { primaryMuscles: ['quadriceps'], secondaryMuscles: ['glutes'], sets: 4 },
  ]);
  it('series por zona (secundario = 0,5) y nivel', () => {
    const by = Object.fromEntries(week.map((w) => [w.slug, w]));
    expect(by.chest).toMatchObject({ sets: 10, level: 'objetivo' });
    expect(by.triceps).toMatchObject({ sets: 5, level: 'medio' });
    expect(by.quadriceps).toMatchObject({ sets: 4, level: 'medio' });
    expect(by.gluteal).toMatchObject({ sets: 2, level: 'bajo' });
    expect(by.calves).toMatchObject({ sets: 0, level: 'nada' });
  });
  it('descuidados: poco esta semana y 7+ días sin trabajarlos', () => {
    const n = neglectedSlugs(week, [
      { date: '2026-12-15', primaryMuscles: ['calves'] },
      { date: '2026-12-01', primaryMuscles: ['hamstrings'] },
    ], '2026-12-17');
    const slugs = n.map((x) => x.slug);
    expect(slugs).not.toContain('calves'); // hace 2 días
    expect(slugs).not.toContain('chest'); // objetivo cumplido
    expect(n.find((x) => x.slug === 'hamstring')!.days).toBe(16);
    expect(n[0].days).toBeNull(); // sin registros primero
  });
});
