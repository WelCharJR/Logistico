import test from "node:test";
import assert from "node:assert/strict";
import { initialLayout, normalizeLayout } from "../hangar/layout.js";
import { makeFactory, makeHangar, migrateV1, sanitizeFactory } from "./factory.js";
import { makeBackup, readBackup } from "./backup.js";

test("backup novo vai e volta igual", () => {
  const f = migrateV1(initialLayout);
  const b = makeBackup(f, new Date("2026-12-01T12:00:00Z"));
  assert.deepEqual([b.format, b.version, b.exportedAt], ["logistica-fabrica", 2, "2026-12-01T12:00:00.000Z"]);
  assert.deepEqual(readBackup(JSON.parse(JSON.stringify(b))), sanitizeFactory(JSON.parse(JSON.stringify(f))).factory);
});
test("arquivo inválido ou de formato antigo devolve null", () => {
  assert.equal(readBackup({}), null);
  assert.equal(readBackup({ format: "hangar-logistica", version: 1, layout: JSON.parse(JSON.stringify(normalizeLayout(initialLayout))) }), null);
  const bad = makeBackup(migrateV1(initialLayout), new Date());
  bad.factory.buildings[0].content.kanbans[0].slots = [];
  assert.equal(readBackup(JSON.parse(JSON.stringify(bad))), null);
});
test("backup com prédio sem conteúdo é aceito", () => {
  const f = makeFactory([makeHangar(initialLayout), { id: "P-01", type: "predio", name: "P", x: 0, z: 0, rotation: 0, width: 24, depth: 16, height: 8, model: null }]);
  assert.equal(readBackup(JSON.parse(JSON.stringify(makeBackup(f, new Date())))).buildings.length, 2);
});
test("backup leva group e tipos novos", () => {
  const empty = { kanbans: [], areas: [], paths: [], hall: { width: 60, depth: 44 } };
  const cob = { id: "P-01", type: "cobertura", name: "C", x: 80, z: 0, rotation: 0, width: 40, depth: 10, height: 5, model: null, group: "Ala" };
  const f = makeFactory([makeHangar(empty, { group: "Ala" }), cob], [{ id: "S-01", kind: "bus_stop", x: 0, z: 50, rotation: 0, width: 40, depth: 15 }]);
  const r = readBackup(JSON.parse(JSON.stringify(makeBackup(f, new Date()))));
  assert.equal(r.buildings[0].group, "Ala");
  assert.deepEqual([r.buildings[1].type, r.buildings[1].group], ["cobertura", "Ala"]);
  assert.equal(r.site.surfaces[0].kind, "bus_stop");
});
