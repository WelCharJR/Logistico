import { KEY, FACTORY_KEY } from "../domain/constants.js";
import { demoFactory } from "../domain/demo/demoFactory.js";
import { migrateV1, sanitizeFactory } from "../domain/factory/factory.js";

export const STORAGE_WARN_CHARS = 4_000_000;

const readJson = (storage, key) => {
  try {
    return JSON.parse(storage.getItem(key));
  } catch {
    return null;
  }
};

export function loadFactory(storage) {
  if (!storage) return { factory: demoFactory(), source: "new", dropped: 0 };
  try {
    const v2 = sanitizeFactory(readJson(storage, FACTORY_KEY));
    if (v2) return { factory: v2.factory, source: "v2", dropped: v2.dropped };
  } catch {
    /* v2 inválido: tenta o v1 */
  }
  const old = readJson(storage, KEY);
  if (old && typeof old === "object") {
    try {
      return { factory: migrateV1(old), source: "v1", dropped: 0 };
    } catch {
      /* v1 inválido: cai para o hangar de exemplo */
    }
  }
  return { factory: demoFactory(), source: "new", dropped: 0 };
}

const isQuota = (e) =>
  e?.name === "QuotaExceededError" || e?.name === "NS_ERROR_DOM_QUOTA_REACHED" || e?.code === 22 || e?.code === 1014;

export function saveFactory(factory, storage) {
  if (!storage) return { ok: false, error: "unknown" };
  try {
    const json = JSON.stringify(factory);
    storage.setItem(FACTORY_KEY, json);
    return { ok: true, chars: json.length };
  } catch (e) {
    return { ok: false, error: isQuota(e) ? "quota" : "unknown" };
  }
}
