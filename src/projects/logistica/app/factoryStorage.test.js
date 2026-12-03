import test from "node:test";
import assert from "node:assert/strict";
import { KEY, FACTORY_KEY } from "../domain/constants.js";
import { initialLayout } from "../domain/hangar/layout.js";
import { makeFactory, makeHangar, migrateV1 } from "../domain/factory/factory.js";
import { hangarsOf } from "../domain/factory/buildingTypes.js";
import { demoFactory } from "../domain/demo/demoFactory.js";
import { gaviaoPeixotoFactory } from "../domain/demo/gaviaoPeixoto.js";
import { loadFactory, saveFactory, STORAGE_WARN_CHARS } from "./factoryStorage.js";

const fakeStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), m };
};
const v1 = { ...initialLayout, kanbans: initialLayout.kanbans.slice(0, 1) };

test("sem nada salvo, ou com dado inválido: a planta de Gavião Peixoto", () => {
  for (const storage of [fakeStorage(), fakeStorage({ [FACTORY_KEY]: "{quebrado" }), fakeStorage({ [FACTORY_KEY]: JSON.stringify({ version: 2, buildings: [] }) }), null]) {
    const { factory, source } = loadFactory(storage);
    assert.equal(source, "new");
    assert.equal(hangarsOf(factory).length, 6);
    assert.ok(hangarsOf(factory).some((h) => h.name === "G-1350 Logística"));
  }
});

test("fábrica salva continua a dela (a demonstração de 2 hangares não vira planta)", () => {
  const { factory, source } = loadFactory(fakeStorage({ [FACTORY_KEY]: JSON.stringify(demoFactory()) }));
  assert.equal(source, "v2");
  assert.deepEqual(factory.buildings.map((b) => b.id), ["H-01", "H-02"]);
});

test("planta guardada fica abaixo do aviso de armazenamento", () => {
  assert.ok(JSON.stringify(gaviaoPeixotoFactory()).length < STORAGE_WARN_CHARS);
});

test("só v1 salvo: converte em H-01", () => {
  const { factory, source } = loadFactory(fakeStorage({ [KEY]: JSON.stringify(v1) }));
  assert.equal(source, "v1");
  assert.equal(factory.buildings[0].id, "H-01");
  assert.equal(factory.buildings[0].content.kanbans.length, 1);
});

test("v2 salvo tem prioridade sobre v1", () => {
  const f = makeFactory([makeHangar(initialLayout, { id: "H-07" })]);
  const { factory, source } = loadFactory(fakeStorage({ [KEY]: JSON.stringify(v1), [FACTORY_KEY]: JSON.stringify(f) }));
  assert.equal(source, "v2");
  assert.equal(factory.buildings[0].id, "H-07");
});

test("v2 corrompido não quebra", () => {
  assert.equal(loadFactory(fakeStorage({ [FACTORY_KEY]: "{quebrado" })).source, "new");
  assert.equal(loadFactory(fakeStorage({ [FACTORY_KEY]: "{quebrado", [KEY]: JSON.stringify(v1) })).source, "v1");
  assert.equal(loadFactory(fakeStorage({ [KEY]: "{quebrado" })).source, "new");
});

test("saveFactory grava em FACTORY_KEY e devolve o tamanho", () => {
  const s = fakeStorage();
  const f = makeFactory([makeHangar(initialLayout)]);
  const r = saveFactory(f, s);
  assert.deepEqual(r, { ok: true, chars: JSON.stringify(f).length });
  assert.equal(s.m.get(FACTORY_KEY), JSON.stringify(f));
  assert.equal(s.m.has(KEY), false);
  assert.equal(STORAGE_WARN_CHARS, 4_000_000);
});

test("armazenamento cheio não lança erro", () => {
  const s = { ...fakeStorage(), setItem() { throw new DOMException("x", "QuotaExceededError"); } };
  assert.deepEqual(saveFactory(makeFactory([makeHangar(initialLayout)]), s), { ok: false, error: "quota" });
  const t = { ...fakeStorage(), setItem() { throw new Error("y"); } };
  assert.deepEqual(saveFactory(makeFactory([makeHangar(initialLayout)]), t), { ok: false, error: "unknown" });
});

test("armazenamento cheio em outros navegadores", () => {
  const f = makeFactory([makeHangar(initialLayout)]);
  const fail = (e) => ({ ...fakeStorage(), setItem() { throw e; } });
  const named = new Error("x");
  named.name = "NS_ERROR_DOM_QUOTA_REACHED";
  const c22 = Object.assign(new Error("x"), { code: 22 });
  for (const e of [named, c22, { code: 1014 }]) {
    assert.deepEqual(saveFactory(f, fail(e)), { ok: false, error: "quota" });
  }
});

test("sem armazenamento (null): carrega fábrica nova e não grava", () => {
  assert.equal(loadFactory(null).source, "new");
  assert.deepEqual(saveFactory(makeFactory([makeHangar(initialLayout)]), null), { ok: false, error: "unknown" });
});

test("armazenamento que lança erro que não é de cota: carrega nova e grava com erro desconhecido", () => {
  const boom = () => {
    throw new DOMException("x", "SecurityError");
  };
  const storage = { getItem: boom, setItem: boom };
  assert.equal(loadFactory(storage).source, "new");
  assert.deepEqual(saveFactory(makeFactory([makeHangar(initialLayout)]), storage), { ok: false, error: "unknown" });
});

test("loadFactory informa quantos prédios inválidos foram descartados", () => {
  const f = migrateV1(initialLayout);
  const raw = JSON.parse(JSON.stringify(f));
  raw.buildings.push({ id: "H-02" });
  const r = loadFactory(fakeStorage({ [FACTORY_KEY]: JSON.stringify(raw) }));
  assert.deepEqual([r.source, r.dropped, r.factory.buildings.length], ["v2", 1, 1]);
  assert.equal(loadFactory(null).dropped, 0);
});
