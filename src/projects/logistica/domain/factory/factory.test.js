import test from "node:test";
import assert from "node:assert/strict";
import { initialLayout, normalizeLayout } from "../hangar/layout.js";
import { makeHangar, layoutOf, makeFactory, migrateV1, withLayout, sanitizeFactory } from "./factory.js";
import { nextBuildingId } from "./ids.js";

test("v1 vira H-01 com os padrões da conversão", () => {
  const f = migrateV1({ ...initialLayout, hall: { width: 60, depth: 44 } });
  assert.equal(f.version, 2);
  assert.deepEqual(f.site, { ground: "grass" });
  const [h] = f.buildings;
  assert.deepEqual([h.id, h.type, h.name, h.x, h.z, h.rotation, h.width, h.depth, h.docks, h.model], ["H-01", "hangar", "Hangar 1", 0, 0, 0, 60, 44, 2, null]);
  assert.deepEqual(h.gates, { start: true, end: true });
  assert.equal(h.content.kanbans.length, 3);
  assert.equal("hall" in h.content, false);
});
test("layoutOf(makeHangar(l)) devolve o mesmo layout, inclusive campos desconhecidos", () => {
  const l = { ...normalizeLayout(initialLayout), extra: { futuro: 1 } };
  assert.deepEqual(layoutOf(makeHangar(l)), { ...l, gates: { start: true, end: true }, docks: 2 });
});
test("makeHangar não copia gates/docks do layout para o conteúdo; withLayout só os grava se o layout os traz", () => {
  const l = { ...normalizeLayout(initialLayout), gates: { start: false, end: true }, docks: 1 };
  const h = makeHangar(l);
  assert.equal("gates" in h.content || "docks" in h.content, false);
  const f = makeFactory([{ ...makeHangar(initialLayout), gates: { start: true, end: false }, docks: 0 }]);
  const same = withLayout(f, "H-01", { ...initialLayout, hall: { width: 60, depth: 44 } }).buildings[0];
  assert.deepEqual([same.gates, same.docks], [{ start: true, end: false }, 0]);
  const g = withLayout(f, "H-01", l).buildings[0];
  assert.deepEqual([g.gates, g.docks, "gates" in g.content, "docks" in g.content], [{ start: false, end: true }, 1, false, false]);
});
test("withLayout troca só o prédio pedido e não muda o original", () => {
  const f = makeFactory([makeHangar(initialLayout), makeHangar(initialLayout, { id: "H-02", name: "B" })]);
  const g = withLayout(f, "H-02", { ...initialLayout, kanbans: [], hall: { width: 80, depth: 50 } });
  assert.equal(g.buildings[0], f.buildings[0]);
  assert.deepEqual([g.buildings[1].content.kanbans.length, g.buildings[1].width, g.buildings[1].depth], [0, 80, 50]);
  assert.equal(f.buildings[1].content.kanbans.length, 3);
  assert.throws(() => withLayout(f, "H-09", initialLayout));
});
test("sanitizeFactory recusa formato errado e completa campos que faltam", () => {
  assert.equal(sanitizeFactory(null), null);
  assert.equal(sanitizeFactory({ version: 1, buildings: [] }), null);
  assert.equal(sanitizeFactory({ version: 2, buildings: [] }), null);
  assert.equal(sanitizeFactory({ version: 2, buildings: [{ id: "H-01", content: { kanbans: "x", areas: [], paths: [] } }] }), null);
  const f = sanitizeFactory({ version: 2, buildings: [{ id: "H-01", content: { kanbans: [], areas: [], paths: [] } }] }).factory;
  assert.deepEqual([f.buildings[0].type, f.buildings[0].docks, f.buildings[0].gates.start], ["hangar", 2, true]);
});

const good = (id, extra = 0) => {
  const h = makeHangar({ ...initialLayout, kanbans: initialLayout.kanbans.slice(0, 1 + extra) }, { id });
  return JSON.parse(JSON.stringify(h));
};
test("nextBuildingId usa o menor número livre", () => {
  assert.equal(nextBuildingId([]), "H-01");
  assert.equal(nextBuildingId([{ id: "H-01" }, { id: "H-03" }]), "H-02");
  assert.equal(nextBuildingId(Array.from({ length: 99 }, (_, i) => ({ id: `H-${String(i + 1).padStart(2, "0")}` }))), "H-100");
});
test("prédio inválido é descartado e contado; os outros ficam", () => {
  const r = sanitizeFactory({ version: 2, buildings: [good("H-01"), { id: "H-02" }] });
  assert.deepEqual([r.factory.buildings.length, r.dropped], [1, 1]);
  assert.equal(sanitizeFactory({ version: 2, buildings: [{ id: "H-02" }, null] }), null);
});
test("id repetido é renomeado sem perder conteúdo", () => {
  const r = sanitizeFactory({ version: 2, buildings: [good("H-01"), good("H-01", 1)] });
  assert.deepEqual(r.factory.buildings.map((b) => b.id), ["H-01", "H-02"]);
  assert.equal(r.factory.buildings[1].content.kanbans.length, 2);
  assert.equal(r.dropped, 0);
});
test("portões e docas são normalizados", () => {
  const run = (patch) => sanitizeFactory({ version: 2, buildings: [{ ...good("H-01"), ...patch }] }).factory.buildings[0];
  assert.deepEqual(run({ gates: { start: "x", end: 0 } }).gates, { start: true, end: false });
  assert.deepEqual(run({ gates: null }).gates, { start: true, end: true });
  assert.deepEqual([run({ docks: 7 }).docks, run({ docks: -1 }).docks, run({ docks: 1.6 }).docks, run({ docks: "a" }).docks], [2, 0, 2, 2]);
});
test("sanitizeFactory é idempotente em JSON", () => {
  const f1 = sanitizeFactory({ version: 2, buildings: [good("H-01"), good("H-01", 1)] }).factory;
  const f2 = sanitizeFactory(JSON.parse(JSON.stringify(f1))).factory;
  assert.deepEqual(f2, f1);
});
