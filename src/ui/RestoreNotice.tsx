import { count } from 'drizzle-orm';

import { db } from '@/db/client';
import { workout } from '@/db/schema';
import { useAsyncQuery } from '@/hooks/useDb';
import { deleteMeta, getMeta, META } from '@/repositories/meta';

import { Banner, BigButton, Card } from './components';

/** Aviso único al arrancar con datos restaurados desde la copia automática de Android. */
export function RestoreNotice() {
  const { data, reload } = useAsyncQuery('restore-notice', async () => {
    if (!(await getMeta(db, META.restoreNotice))) return null;
    const [{ n }] = await db.select({ n: count() }).from(workout);
    return { workouts: n };
  });
  if (!data) return null;
  return (
    <Card>
      <Banner kind="ok">{`Datos restaurados desde la copia automática de Android: ${data.workouts} entrenos, rutinas, peso y comidas. Las fotos no van en esa copia: si las tenías, restaura tu ZIP en Ajustes → Copia de seguridad.`}</Banner>
      <BigButton
        title="Entendido"
        icon="check"
        kind="secondary"
        onPress={async () => {
          await deleteMeta(db, META.restoreNotice);
          reload();
        }}
      />
    </Card>
  );
}
