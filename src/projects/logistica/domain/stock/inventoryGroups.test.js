import { test } from "node:test";
import assert from "node:assert/strict";
import { groupInventory } from "./inventoryGroups.js";

const kanbans = [
  { id: "K-01", slots: [{ id: "A-1", code: "NAS1097", name: "Rebite", qty: 10, unit: "un" }, { id: "A-2", code: "NAS1097", qty: 5, unit: "un" }, { id: "A-3" }] },
  { id: "K-02", slots: [{ id: "A-1", code: "nas1097", name: "", qty: "3", unit: "un" }, { id: "A-2", code: "MS21042", name: "Porca", qty: 80, unit: "un" }] },
];

test("agrupa as caixas por código (sem diferenciar maiúsculas) e soma as quantidades", () => {
  const groups = groupInventory(kanbans);
  assert.deepEqual(groups.map((g) => g.code), ["MS21042", "NAS1097"]);
  const nas = groups[1];
  assert.equal(nas.qty, 18);
  assert.equal(nas.boxes.length, 3);
  assert.deepEqual(nas.kanbans, ["K-01", "K-02"]);
  assert.equal(nas.name, "Rebite");
  assert.equal(nas.mixedUnits, false);
});

test("filtra por código ou descrição", () => {
  assert.deepEqual(groupInventory(kanbans, "porca").map((g) => g.code), ["MS21042"]);
  assert.deepEqual(groupInventory(kanbans, " nas ").map((g) => g.code), ["NAS1097"]);
  assert.deepEqual(groupInventory(kanbans, "xyz"), []);
});

test("unidades diferentes no mesmo código ficam marcadas", () => {
  const g = groupInventory([{ id: "K", slots: [{ id: "1", code: "X", qty: 1, unit: "un" }, { id: "2", code: "X", qty: 2, unit: "kg" }] }]);
  assert.equal(g[0].mixedUnits, true);
});

test("fábrica com prédio sem conteúdo: só os hangares entram na gaveta", () => {
  const factory = {
    version: 2,
    site: {},
    buildings: [
      { id: "H-01", type: "hangar", name: "Hangar 1", content: { kanbans, areas: [], paths: [] } },
      { id: "P-01", type: "bombeiros", name: "Bombeiros 1", width: 30, depth: 20, height: 8 },
    ],
  };
  const groups = groupInventory(factory);
  assert.deepEqual(groups.map((g) => g.code), ["MS21042", "NAS1097"]);
  assert.ok(groups.every((g) => g.boxes.every((b) => b.buildingId === "H-01")));
  assert.deepEqual(groupInventory(factory, "porca")[0].kanbans, ["H-01 K-02"]);
});
