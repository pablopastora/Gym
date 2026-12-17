/**
 * Copia automática de Android (Auto Backup / Google Drive) para los datos de la app.
 *
 * Incluye la base de datos (expo-sqlite la guarda en files/SQLite) y las preferencias
 * (estado del temporizador). Excluye las fotos y las copias automáticas: Android solo
 * guarda hasta 25 MB por app y, si se pasa, no guarda nada; las fotos van en la copia ZIP.
 * También excluye `backup-marker/`, que sirve para detectar que los datos se han
 * restaurado desde una copia (ver src/services/backupMarker.ts).
 */
const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const RULES = `
    <include domain="file" path="SQLite/" />
    <include domain="database" path="." />
    <include domain="sharedpref" path="." />`;

function backupRulesXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- Android 11 o anterior. Generado por plugins/withAutoBackup.js -->
<full-backup-content>${RULES}
</full-backup-content>
`;
}

function dataExtractionRulesXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- Android 12+. Generado por plugins/withAutoBackup.js -->
<data-extraction-rules>
  <cloud-backup>${RULES.replace(/\n {4}/g, '\n      ')}
  </cloud-backup>
  <device-transfer>${RULES.replace(/\n {4}/g, '\n      ')}
  </device-transfer>
</data-extraction-rules>
`;
}

function withBackupManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.$['android:allowBackup'] = 'true';
    app.$['android:fullBackupContent'] = '@xml/backup_rules';
    app.$['android:dataExtractionRules'] = '@xml/data_extraction_rules';
    return cfg;
  });
}

function withBackupXml(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'backup_rules.xml'), backupRulesXml());
      fs.writeFileSync(path.join(dir, 'data_extraction_rules.xml'), dataExtractionRulesXml());
      return cfg;
    },
  ]);
}

module.exports = function withAutoBackup(config) {
  return withBackupXml(withBackupManifest(config));
};
module.exports.backupRulesXml = backupRulesXml;
module.exports.dataExtractionRulesXml = dataExtractionRulesXml;
