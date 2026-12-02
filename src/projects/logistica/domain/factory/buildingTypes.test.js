import test from "node:test";
import assert from "node:assert/strict";
import { BUILDING_TYPES, OTHER_LIMITS, isHangar, hangarsOf, typeOf, makeBuilding } from "./buildingTypes.js";

test("typeOf: ausente é hangar, conhecido fica, resto vira predio", () => {
  assert.equal(typeOf(undefined), "hangar");
  assert.equal(typeOf(null), "hangar");
  assert.equal(typeOf("auditorio"), "auditorio");
  assert.equal(typeOf("garagem"), "predio");
  assert.equal(typeOf("toString"), "predio");
  assert.equal(typeOf(7), "predio");
});
test("tabela de tipos e limites", () => {
  assert.deepEqual(BUILDING_TYPES.servicos, { label: "Centro de serviços", size: [40, 24, 9] });
  assert.equal(BUILDING_TYPES.hangar.label, "Hangar");
  assert.deepEqual(OTHER_LIMITS, { width: [8, 200], depth: [8, 200], height: [3, 40] });
});
test("makeBuilding usa o size do tipo e prende as medidas", () => {
  const b = makeBuilding("refeitorio", { id: "P-01", name: "R" });
  assert.deepEqual(b, { id: "P-01", type: "refeitorio", name: "R", x: 0, z: 0, rotation: 0, width: 40, depth: 30, height: 7, model: null });
  const c = makeBuilding("predio", { id: "P-02", name: "X", width: 1, depth: 999, height: 99 });
  assert.deepEqual([c.width, c.depth, c.height], [8, 200, 40]);
});
test("isHangar e hangarsOf", () => {
  const f = { buildings: [{ id: "H-01", type: "hangar" }, { id: "H-02" }, { id: "P-01", type: "predio" }] };
  assert.equal(isHangar(f.buildings[2]), false);
  assert.deepEqual(hangarsOf(f).map((b) => b.id), ["H-01", "H-02"]);
});
