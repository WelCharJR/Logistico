import { makeBackup } from "../domain/factory/backup.js";

// Baixa o backup da fábrica inteira (JSON) com o nome backup-fabrica-AAAA-MM-DD.json.
export function downloadBackup(factory, now = new Date()) {
  const backup = makeBackup(factory, now);
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "backup-fabrica-" + now.toISOString().slice(0, 10) + ".json";
  link.click();
  URL.revokeObjectURL(url);
}
