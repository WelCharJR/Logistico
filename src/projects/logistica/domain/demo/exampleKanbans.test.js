import test from "node:test";
import assert from "node:assert/strict";
import { exampleKanbans } from "./exampleKanbans.js";
import { rectsOverlap } from "../hangar/placement.js";
import { minHallFor } from "../hangar/hallSize.js";

const NOW = Date.parse("2026-12-02T12:00:00Z");
const HALL = { width: 116, depth: 110 };
const NAMES = ["Fixadores fuselagem", "Elétrica"];

test("exampleKanbans: até 40, sem sobrepor, dentro do salão, junto do fundo", () => {
  const ks = exampleKanbans(HALL, { names: NAMES, count: 99 }, NOW);
  assert.equal(ks.length, 40);
  assert.deepEqual(exampleKanbans(HALL, { names: NAMES, count: -3 }, NOW), []);
  assert.equal(exampleKanbans(HALL, { names: NAMES, count: 5 }, NOW).length, 5);
  for (let i = 0; i < ks.length; i++)
    for (let j = i + 1; j < ks.length; j++) assert.equal(rectsOverlap(ks[i], ks[j]), false, `${ks[i].id} × ${ks[j].id}`);
  const min = minHallFor({ kanbans: ks, areas: [], paths: [] });
  assert.ok(min.width <= HALL.width && min.depth <= HALL.depth, JSON.stringify(min));
  ks.forEach((k) => assert.ok(k.z < 0, k.id));
  assert.equal(ks[0].z, -HALL.depth / 2 + 10);
  // colunas centradas: floor((116 − 24) / 8) = 11, de −40 a 40
  assert.deepEqual([...new Set(ks.map((k) => k.x))].sort((a, b) => a - b), [-40, -32, -24, -16, -8, 0, 8, 16, 24, 32, 40]);
  assert.deepEqual(ks.slice(0, 3).map((k) => [k.id, k.name, k.rotation]), [
    ["K-01", "Fixadores fuselagem 1", 0],
    ["K-02", "Elétrica 1", 0],
    ["K-03", "Fixadores fuselagem 2", 0],
  ]);
});

test("exampleKanbans: mesmo resultado para o mesmo now; caixas preenchidas", () => {
  const a = exampleKanbans(HALL, { names: NAMES, count: 12 }, NOW);
  const b = exampleKanbans(HALL, { names: NAMES, count: 12 }, NOW);
  assert.deepEqual(a, b);
  a.forEach((k) => {
    assert.equal(k.slots.length, 60);
    assert.ok(k.slots.some((s) => s.code), k.id);
  });
});
