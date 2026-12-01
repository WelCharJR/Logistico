import test from "node:test";
import assert from "node:assert/strict";
import { MEMORY, loadMemory, pushRecent, saveMemory, toggleFav } from "./searchMemory.js";

const fakeStorage = (init = {}) => {
  const data = { ...init };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = v), data };
};

test("recentes: mais nova primeiro, sem repetir (maiúsculas iguais), com limite", () => {
  let r = [];
  r = pushRecent(r, "ms21042");
  r = pushRecent(r, "NAS1611");
  r = pushRecent(r, "  MS21042 ");
  assert.deepEqual(r, ["MS21042", "NAS1611"]);
  assert.deepEqual(pushRecent(r, "a"), r, "uma letra não entra");
  for (let i = 0; i < 10; i++) r = pushRecent(r, "P" + i);
  assert.equal(r.length, MEMORY.recentMax);
  assert.equal(r[0], "P9");
});

test("favoritos: liga e desliga pelo código, em maiúsculas", () => {
  let f = toggleFav([], "ms21042l3");
  assert.deepEqual(f, ["MS21042L3"]);
  f = toggleFav(f, "MS21042L3");
  assert.deepEqual(f, []);
});

test("guardar e carregar; dados estragados ou sem armazenamento não quebram", () => {
  const s = fakeStorage();
  saveMemory({ recent: ["A1"], favs: ["B2"] }, s);
  assert.deepEqual(loadMemory(s), { recent: ["A1"], favs: ["B2"] });
  assert.deepEqual(loadMemory(fakeStorage({ [MEMORY.key]: "{quebrado" })), { recent: [], favs: [] });
  assert.deepEqual(loadMemory(fakeStorage({ [MEMORY.key]: JSON.stringify({ recent: [1, "ok"], favs: "x" }) })), { recent: ["ok"], favs: [] });
  assert.deepEqual(loadMemory(undefined), { recent: [], favs: [] });
  saveMemory({ recent: [], favs: [] }, undefined); // não lança
});

test("memória de busca com armazenamento bloqueado não lança erro", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new DOMException("blocked", "SecurityError"); } });
  try {
    assert.deepEqual(loadMemory(), { recent: [], favs: [] });
    assert.doesNotThrow(() => saveMemory({ recent: ["A1"], favs: [] }));
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});
