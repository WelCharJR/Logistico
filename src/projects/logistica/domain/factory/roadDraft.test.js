import test from "node:test";
import assert from "node:assert/strict";
import { emptyDraft, draftAdd, draftUndo, draftReady } from "./roadDraft.js";

test("rascunho: duplo clique não repete ponto; desfazer tira o último; anel pronto com 3", () => {
  let d = emptyDraft();
  assert.deepEqual(d, { points: [], closed: false, width: 8 });
  d = draftAdd(d, { x: 0.4, z: -0.2 });
  d = draftAdd(d, { x: 0.1, z: 0.3 });
  assert.deepEqual(d.points, [[0, 0]]);
  assert.equal(draftReady(d), false);
  d = draftAdd(d, { x: 10.6, z: 0 });
  assert.deepEqual(d.points, [[0, 0], [11, 0]]);
  assert.equal(draftReady(d), true);
  const ring = { ...d, closed: true };
  assert.equal(draftReady(ring), false);
  assert.equal(draftReady(draftAdd(ring, { x: 5, z: 5 })), true);
  assert.deepEqual(draftUndo(d).points, [[0, 0]]);
  assert.deepEqual(emptyDraft().points, []);
});

test("rascunho: ponto com NaN ou infinito é ignorado", () => {
  const d = draftAdd(emptyDraft(), { x: 1, z: 1 });
  assert.equal(draftAdd(d, { x: NaN, z: 0 }), d);
  assert.equal(draftAdd(d, { x: 0, z: Infinity }), d);
  assert.equal(draftAdd(d, null), d);
});
