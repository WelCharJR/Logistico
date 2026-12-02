import test from "node:test";
import assert from "node:assert/strict";
import { BUILD_BUDGET_MS, createKanbanBuilder } from "./kanbanBuilder.js";

// Relógio falso: cada estante "custa" cost[id] ms; as tarefas custam taskMs.
function setup(ids, { cost = () => 3, taskMs = 20 } = {}) {
  let clock = 0;
  const added = [];
  const stage = { scene: { add: (g) => added.push(g.id) }, kanbanMeshes: new Map(), racks: [], slotGroups: [] };
  const kanbans = ids.map((id) => ({ id }));
  const build = (k) => {
    clock += cost(k.id);
    const bin = { userData: { slotId: "1" } };
    return { id: k.id, traverse: (fn) => [{ userData: {} }, bin].forEach(fn) };
  };
  const builder = createKanbanBuilder(stage, ids, () => kanbans, { build, now: () => clock });
  return { builder, stage, added, kanbans, task: (fn) => builder.add(() => ((clock += taskMs), fn?.())) };
}

test("monta por lotes dentro do orçamento de 8 ms e só registra as já montadas", () => {
  const ids = ["K-1", "K-2", "K-3", "K-4", "K-5"];
  const { builder, stage } = setup(ids, { cost: () => 3 });
  assert.equal(BUILD_BUDGET_MS, 8);
  assert.equal(builder.step(), false);
  // 3 ms cada: a 1ª (0→3), a 2ª (3+3≤8 → 6), a 3ª estouraria (6+3>8)
  assert.deepEqual([...stage.kanbanMeshes.keys()], ["K-1", "K-2"]);
  assert.equal(stage.racks.length, 2);
  assert.equal(stage.slotGroups.length, 2); // só os nós com slotId
  assert.ok(builder.stats.lastMs <= BUILD_BUDGET_MS);
  builder.step();
  builder.step();
  assert.equal(builder.done(), true);
  assert.equal(stage.kanbanMeshes.size, 5);
});

test("sempre monta pelo menos uma por quadro, mesmo acima do orçamento", () => {
  const { builder, stage } = setup(["A", "B"], { cost: () => 12 });
  builder.step();
  assert.equal(stage.kanbanMeshes.size, 1);
  assert.equal(builder.stats.lastMs, 12);
});

test("tarefas vêm antes das estantes, uma por quadro quando estouram o orçamento", () => {
  const order = [];
  const { builder, stage, task } = setup(["K-1"]);
  task(() => order.push("site"));
  task(() => order.push("areas"));
  builder.step();
  assert.deepEqual(order, ["site"]);
  assert.equal(stage.kanbanMeshes.size, 0);
  builder.step();
  builder.step();
  assert.deepEqual(order, ["site", "areas"]);
  assert.equal(stage.kanbanMeshes.size, 1);
  assert.equal(builder.done(), true);
});

test("orçamento infinito: tudo de uma vez (palco refeito na mesma tela)", () => {
  const { builder, stage, task } = setup(["A", "B", "C"], { cost: () => 30 });
  task();
  assert.equal(builder.step(Infinity), true);
  assert.equal(stage.kanbanMeshes.size, 3);
});

test("pula ids apagados do layout e passa a estante pedida pela busca na frente", () => {
  const { builder, stage, kanbans } = setup(["A", "B", "C", "D"], { cost: () => 5 });
  kanbans.splice(1, 1); // B apagado antes de ser montado
  assert.equal(builder.prioritize("D"), true);
  assert.equal(builder.prioritize("nope"), false);
  builder.step();
  assert.deepEqual([...stage.kanbanMeshes.keys()], ["D"]);
  builder.step(Infinity);
  assert.deepEqual([...stage.kanbanMeshes.keys()], ["D", "A", "C"]);
  assert.equal(builder.prioritize("A"), false); // já montada
});

test("onBuilt prepara cada estante nova dentro do mesmo passo", () => {
  const prepared = [];
  const { builder } = setup(["A", "B"], { cost: () => 1 });
  builder.step(undefined, (g) => prepared.push(g.id));
  assert.deepEqual(prepared, ["A", "B"]);
});
