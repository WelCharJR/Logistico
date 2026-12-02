import test from "node:test";
import assert from "node:assert/strict";
import { drawnLimits, sliceDrawn } from "./drawnChunks.js";

test("drawnLimits: uma tarefa por item e a última sempre libera tudo, mesmo sem itens", () => {
  assert.deepEqual(drawnLimits(0), [Infinity]);
  assert.deepEqual(drawnLimits(1), [Infinity]);
  assert.deepEqual(drawnLimits(4), [1, 2, 3, Infinity]);
});

test("sliceDrawn: áreas primeiro, depois caminhos; Infinity mostra o que vier depois", () => {
  const areas = ["a1", "a2"];
  const paths = ["p1", "p2"];
  assert.deepEqual(sliceDrawn(areas, paths, 0), [[], []]);
  assert.deepEqual(sliceDrawn(areas, paths, 1), [["a1"], []]);
  assert.deepEqual(sliceDrawn(areas, paths, 3), [["a1", "a2"], ["p1"]]);
  // hangar vazio: depois da última tarefa, uma área desenhada depois aparece
  const last = drawnLimits(0).at(-1);
  assert.deepEqual(sliceDrawn(["nova"], ["c"], last), [["nova"], ["c"]]);
});
