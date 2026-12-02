import { test } from "node:test";
import assert from "node:assert/strict";
import { factoryMatches, parseHangarParam, searchFactory, spreadByHangar, withoutHangarParam } from "./searchFactory.js";
import { boxesByHangar, groupInventory } from "../stock/inventoryGroups.js";
import { groupResults } from "../stock/stock.js";

const building = (id, kanbans) => ({ id, type: "hangar", name: "Hangar " + id, x: 0, z: 0, rotation: 0, width: 60, depth: 44, content: { kanbans, areas: [], paths: [] } });
const factory = {
  version: 2,
  site: {},
  buildings: [
    building("H-02", [{ id: "K-02", slots: [{ id: "A-1", code: "NAS1097", name: "Rebite", qty: 4, unit: "un" }, { id: "A-2", code: "MS21042", name: "Porca", qty: 8, unit: "un" }] }]),
    building("H-01", [{ id: "K-01", slots: [{ id: "B-3", code: "NAS1097", name: "Rebite", qty: 10, unit: "un" }, { id: "B-4" }] }]),
  ],
};

test("busca acha o código em todos os hangares, agrupado por hangar", () => {
  const found = searchFactory(factory, "nas1097");
  assert.equal(found.length, 2);
  assert.deepEqual(found.map((r) => r.buildingId), ["H-01", "H-02"]);
  assert.deepEqual(found[0], { buildingId: "H-01", buildingName: "Hangar H-01", kanbanId: "K-01", slotId: "B-3", code: "NAS1097", name: "Rebite", qty: 10, unit: "un" });
  // descrição também conta, como hoje
  assert.deepEqual(searchFactory(factory, "porca").map((r) => r.kanbanId), ["K-02"]);
  // dentro de um hangar, o próprio vem primeiro
  assert.deepEqual(factoryMatches(factory, "NAS", { firstId: "H-02" }).map((r) => r.buildingId), ["H-02", "H-01"]);
  // código escolhido: só ele, exato
  assert.equal(factoryMatches(factory, "NAS1097", { exactCode: "nas1097" }).length, 2);
});

test("busca vazia não devolve nada", () => {
  assert.deepEqual(searchFactory(factory, ""), []);
  assert.deepEqual(searchFactory(factory, "   "), []);
  assert.deepEqual(searchFactory(factory, "XYZ"), []);
});

test("parseHangarParam aceita minúsculas e recusa inexistente", () => {
  assert.equal(parseHangarParam("?hangar=h-02", factory), "H-02");
  assert.equal(parseHangarParam("?data=factory&hangar=H-01", factory), "H-01");
  assert.equal(parseHangarParam("?hangar=H-09", factory), null);
  assert.equal(parseHangarParam("", factory), null);
});

test("parseHangarParam não abre prédio que não é hangar", () => {
  const withOther = { ...factory, buildings: [...factory.buildings, { id: "P-01", type: "refeitorio", name: "Refeitório 1", x: 200, z: 0, rotation: 0, width: 40, depth: 30, height: 7, model: null }] };
  assert.equal(parseHangarParam("?hangar=p-01", withOther), null);
  assert.equal(parseHangarParam("?hangar=h-01", withOther), "H-01");
});

test("busca e gaveta ignoram prédio sem conteúdo", () => {
  const withOther = { ...factory, buildings: [...factory.buildings, { id: "P-01", type: "predio", name: "NAS1097", x: 200, z: 0, rotation: 0, width: 24, depth: 16, height: 8, model: null }] };
  const found = searchFactory(withOther, "NAS1097", { firstId: "P-01" });
  assert.deepEqual(found.map((r) => r.buildingId), ["H-01", "H-02"]);
  const boxes = groupInventory(withOther).flatMap((g) => g.boxes);
  assert.ok(boxes.length > 0 && boxes.every((b) => b.buildingId !== "P-01"));
});

test("groupInventory com fábrica marca o hangar de cada caixa", () => {
  const groups = groupInventory(factory);
  const nas = groups.find((g) => g.code === "NAS1097");
  assert.equal(nas.qty, 14);
  assert.deepEqual(nas.boxes.map((b) => b.buildingId).sort(), ["H-01", "H-02"]);
  assert.deepEqual(nas.kanbans.sort(), ["H-01 K-01", "H-02 K-02"]);
  // lista de kanbans continua igual (sem hangar)
  assert.equal(groupInventory(factory.buildings[0].content.kanbans)[0].boxes[0].buildingId, undefined);
});

test("lista limitada mostra pelo menos um resultado de cada hangar", () => {
  const groups = [..."AAAAAAAAAAAA"].map((_, i) => ({ buildingId: "H-01", i })).concat([{ buildingId: "H-02", i: 99 }]);
  const shown = spreadByHangar(groups, 10);
  assert.equal(shown.length, 10);
  assert.deepEqual(shown.map((g) => g.i), [0, 1, 2, 3, 4, 5, 6, 7, 8, 99]);
  assert.equal(spreadByHangar(groups.slice(0, 3), 10).length, 3);
});

test("o mesmo kanban em dois hangares vira dois grupos na busca", () => {
  const twin = { ...factory, buildings: factory.buildings.map((b) => ({ ...b, content: { ...b.content, kanbans: [{ id: "K-01", slots: [{ id: "A-1", code: "NAS1097", qty: 1, unit: "un" }] }] } })) };
  const groups = groupResults(factoryMatches(twin, "NAS1097"));
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((g) => g.buildingId).sort(), ["H-01", "H-02"]);
  assert.ok(groups.every((g) => g.kanban.id === "K-01"));
});

test("caixas de um material por hangar, o ativo primeiro", () => {
  const nas = groupInventory(factory).find((g) => g.code === "NAS1097");
  const hangars = boxesByHangar(nas.boxes, "H-02");
  assert.deepEqual(hangars.map((h) => [h.buildingId, h.buildingName, h.boxes.length, h.qty]), [["H-02", "Hangar H-02", 1, 4], ["H-01", "Hangar H-01", 1, 10]]);
  assert.deepEqual(boxesByHangar(nas.boxes).map((h) => h.buildingId), ["H-01", "H-02"]);
  // sem fábrica: um grupo só, sem hangar
  const plain = boxesByHangar(groupInventory(factory.buildings[0].content.kanbans)[0].boxes);
  assert.equal(plain.length, 1);
  assert.equal(plain[0].buildingId, null);
});

test("withoutHangarParam: tira só ?hangar= e mantém o resto", () => {
  assert.equal(withoutHangarParam("?hangar=h-02"), "");
  assert.equal(withoutHangarParam("?data=factory&hangar=H-02"), "?data=factory");
  assert.equal(withoutHangarParam("?hangar=x&data=many&foo=1"), "?data=many&foo=1");
  assert.equal(withoutHangarParam(""), "");
  assert.equal(withoutHangarParam("?data=one"), "?data=one");
});
