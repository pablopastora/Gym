import { eq } from 'drizzle-orm';

import { appMeta } from '@/db/schema';
import type { AppDb } from '@/db/types';

export async function getMeta(db: AppDb, key: string): Promise<string | null> {
  const [r] = await db.select().from(appMeta).where(eq(appMeta.key, key));
  return r?.value ?? null;
}

export async function setMeta(db: AppDb, key: string, value: string) {
  await db.insert(appMeta).values({ key, value }).onConflictDoUpdate({ target: appMeta.key, set: { value } });
}

export async function deleteMeta(db: AppDb, key: string) {
  await db.delete(appMeta).where(eq(appMeta.key, key));
}

export const META = {
  installId: 'install_id',
  restoredAt: 'android_restored_at',
  restoreNotice: 'android_restore_notice',
  lastExportAt: 'last_export_at',
} as const;
