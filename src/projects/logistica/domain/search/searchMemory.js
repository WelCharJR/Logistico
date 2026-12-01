// Buscas recentes e favoritos (guardados no navegador).
export const MEMORY = { recentMax: 6, favMax: 12, key: "logistico:search" };

const norm = (q) => String(q || "").trim();

export function pushRecent(list, query) {
  const q = norm(query);
  if (q.length < 2) return list;
  return [q, ...list.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, MEMORY.recentMax);
}

export function toggleFav(list, code) {
  const c = norm(code).toUpperCase();
  if (!c) return list;
  return list.includes(c) ? list.filter((x) => x !== c) : [c, ...list].slice(0, MEMORY.favMax);
}

export function loadMemory(storage) {
  try {
    const saved = JSON.parse((storage ?? globalThis.localStorage).getItem(MEMORY.key));
    const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
    return { recent: strings(saved?.recent).slice(0, MEMORY.recentMax), favs: strings(saved?.favs).slice(0, MEMORY.favMax) };
  } catch {
    return { recent: [], favs: [] };
  }
}

export function saveMemory(memory, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(MEMORY.key, JSON.stringify(memory));
  } catch {
    /* sem armazenamento: só não guarda */
  }
}
