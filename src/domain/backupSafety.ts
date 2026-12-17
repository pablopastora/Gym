/**
 * Seguridad de datos: detección de restauración desde la copia automática de Android
 * y recordatorio semanal de exportar la copia.
 *
 * El marcador de instalación vive en un archivo que NO entra en la copia de Android;
 * el identificador de instalación, en la base de datos, que sí entra. Si al arrancar hay
 * identificador en la base de datos pero no hay marcador, los datos vienen de una copia.
 */
import { diffDays } from './dates';

export type RestoreState = 'nueva' | 'normal' | 'restaurada';

export function restoreState(p: { markerExists: boolean; dbInstallId: string | null }): RestoreState {
  if (p.markerExists) return 'normal';
  return p.dbInstallId ? 'restaurada' : 'nueva';
}

export function newInstallId(now = Date.now()): string {
  return `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Texto del aviso de copia según los días desde la última exportación. */
export function exportReminderText(lastExportAt: number | null, now = Date.now()): string {
  if (!lastExportAt) return 'Aún no has exportado ninguna copia. Haz una copia completa (ZIP) y guárdala en Google Drive.';
  const d = Math.floor((now - lastExportAt) / 86_400_000);
  if (d <= 0) return 'Has exportado una copia hoy.';
  return `Tu última copia exportada es de hace ${d} ${d === 1 ? 'día' : 'días'}. Exporta la copia completa (ZIP) y guárdala en Google Drive.`;
}

/** ¿Toca recordar? (más de 7 días sin exportar). */
export function exportOverdue(lastExportAt: number | null, today: string, toISO: (d: Date) => string): boolean {
  if (!lastExportAt) return true;
  return diffDays(toISO(new Date(lastExportAt)), today) > 7;
}

export const ANDROID_BACKUP_HELP =
  'Android guarda automáticamente una copia de la base de datos de la app en tu cuenta de Google (Google Drive), una vez al día cuando el móvil está cargando, con wifi y sin usar. ' +
  'Al reinstalar la app o estrenar móvil con la misma cuenta, se restaura sola antes de abrirla.\n\n' +
  'Incluye entrenos, rutinas, peso, medidas, comidas y ajustes. No incluye las fotos (para no pasar del límite de 25 MB de Android): para eso está la copia completa (ZIP).\n\n' +
  'Comprueba que está activa en Ajustes del móvil → Google → Copia de seguridad (o Sistema → Copia de seguridad), y pulsa «Hacer copia ahora».';
