import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { runSeed } from '@/db/seed';
import { restoreState } from '@/domain/backupSafety';
import { exportAll } from '@/repositories/backup';
import { addFoodEntry } from '@/repositories/diary';
import { getMeta, META, setMeta } from '@/repositories/meta';
import { upsertWeight } from '@/repositories/body';
import { searchFoodsLocal } from '@/repositories/foods';
import { food } from '@/db/schema';
import { createTestDb } from '@/test/testDb';

describe('restauración desde la copia automática de Android', () => {
  it('la base de datos copiada (lo que restaura Android) arranca con todos los datos y se detecta', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gym-restore-'));
    try {
      // Móvil viejo: datos de uso normal.
      const { db, raw } = createTestDb();
      await runSeed(db);
      await setMeta(db, META.installId, 'movil-viejo');
      await upsertWeight(db, '2026-12-10', 94.2);
      const pollo = searchFoodsLocal(await db.select().from(food), 'pechuga pollo plancha')[0];
      await addFoodEntry(db, { date: '2026-12-10', meal: 'comida', food: pollo, quantity: 150, unit: 'g' });
      const before = JSON.parse(JSON.stringify(await exportAll(db)));
      // Lo que hace Android: copia files/SQLite/gym.db (tras el checkpoint del WAL).
      const copy = join(dir, 'gym.db');
      raw.exec(`VACUUM INTO '${copy}'`);

      // Móvil nuevo: Android restaura el archivo antes de abrir la app.
      const { db: restored } = createTestDb(copy);
      await runSeed(restored);
      const after = JSON.parse(JSON.stringify(await exportAll(restored)));
      for (const t of Object.keys(before.tables)) expect([t, after.tables[t]]).toEqual([t, before.tables[t]]);
      // Sin marcador de instalación (no entra en la copia) y con id en la base de datos → restaurada.
      expect(restoreState({ markerExists: false, dbInstallId: await getMeta(restored, META.installId) })).toBe('restaurada');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
