import { sanitizeFactory } from "./factory.js";
import { typeOf } from "./buildingTypes.js";

export const makeBackup = (factory, now) => ({ format: "logistica-fabrica", version: 2, exportedAt: now.toISOString(), factory });

const validKanban = (k) =>
  k && typeof k.id === "string" && typeof k.name === "string" && Number.isFinite(k.x) && Number.isFinite(k.z) && Array.isArray(k.slots) && k.slots.length === 60;

export function readBackup(parsed) {
  if (parsed?.format !== "logistica-fabrica" || parsed?.version !== 2) return null;
  const raw = parsed.factory;
  if (!raw || !Array.isArray(raw.buildings)) return null;
  // Valida os kanbans crus antes de sanitizar: a normalização completaria caixas faltantes e esconderia o defeito.
  const ok = raw.buildings.every((b) => typeOf(b?.type) !== "hangar" || (Array.isArray(b?.content?.kanbans) && b.content.kanbans.every(validKanban)));
  if (!ok) return null;
  return sanitizeFactory(raw)?.factory ?? null;
}
