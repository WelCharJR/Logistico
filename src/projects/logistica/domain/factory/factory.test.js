import test from "node:test";
import assert from "node:assert/strict";
import { initialLayout, normalizeLayout } from "../hangar/layout.js";
import { makeHangar, layoutOf, makeFactory, migrateV1, withLayout, sanitizeFactory } from "./factory.js";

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
  assert.deepEqual(layoutOf(makeHangar(l)), l);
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
  const f = sanitizeFactory({ version: 2, buildings: [{ id: "H-01", content: { kanbans: [], areas: [], paths: [] } }] });
  assert.deepEqual([f.buildings[0].type, f.buildings[0].docks, f.buildings[0].gates.start], ["hangar", 2, true]);
});
