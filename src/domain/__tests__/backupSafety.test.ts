import { exportOverdue, exportReminderText, newInstallId, restoreState } from '../backupSafety';
import { toISODate } from '../dates';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const plugin = require('../../../plugins/withAutoBackup');

describe('copia automática de Android', () => {
  it('detecta datos restaurados: id en la base de datos pero sin marcador de instalación', () => {
    expect(restoreState({ markerExists: false, dbInstallId: null })).toBe('nueva');
    expect(restoreState({ markerExists: false, dbInstallId: 'abc' })).toBe('restaurada');
    expect(restoreState({ markerExists: true, dbInstallId: 'abc' })).toBe('normal');
    expect(newInstallId(1)).not.toBe(newInstallId(1));
  });
  it('las reglas incluyen la base de datos (files/SQLite) y no las fotos', () => {
    for (const xml of [plugin.backupRulesXml(), plugin.dataExtractionRulesXml()]) {
      expect(xml).toContain('<include domain="file" path="SQLite/" />');
      expect(xml).toContain('<include domain="sharedpref" path="." />');
      expect(xml).not.toContain('progress-photos');
    }
    expect(plugin.dataExtractionRulesXml()).toContain('<cloud-backup>');
    expect(plugin.dataExtractionRulesXml()).toContain('<device-transfer>');
  });
});

describe('recordatorio de exportar la copia', () => {
  const now = new Date(2026, 11, 17, 12).getTime();
  it('texto según los días desde la última copia', () => {
    expect(exportReminderText(null, now)).toMatch(/Aún no has exportado/);
    expect(exportReminderText(now - 3 * 86_400_000, now)).toMatch(/hace 3 días/);
    expect(exportReminderText(now - 86_400_000, now)).toMatch(/hace 1 día\./);
  });
  it('vencido a partir de 8 días', () => {
    expect(exportOverdue(null, '2026-12-17', toISODate)).toBe(true);
    expect(exportOverdue(new Date(2026, 11, 10, 12).getTime(), '2026-12-17', toISODate)).toBe(false);
    expect(exportOverdue(new Date(2026, 11, 9, 12).getTime(), '2026-12-17', toISODate)).toBe(true);
  });
});
