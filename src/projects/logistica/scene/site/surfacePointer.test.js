import test from "node:test";
import assert from "node:assert/strict";
import { makeFactory, makeHangar } from "../../domain/factory/factory.js";
import { addSurface } from "../../domain/factory/siteSurfaces.js";
import { createSurfaceDrag } from "./surfacePointer.js";

test("arrasto de terreno só começa na peça já selecionada; senão a câmera gira", () => {
  const f = addSurface(makeFactory([makeHangar({ kanbans: [], areas: [], paths: [], hall: { width: 60, depth: 44 } })]), "runway", { x: 0, z: 300 }).factory;
  const previews = [];
  const moves = [];
  const drag = createSurfaceDrag({ previewSurface: (id, o) => previews.push([id, o]) }, { getFactory: () => f, call: (n, ...a) => moves.push([n, ...a]) });
  const pt = { x: 100, z: 300 };
  assert.equal(drag.at(pt), "S-01");
  assert.equal(drag.begin(pt, null), null);
  assert.equal(drag.begin(pt, "H-01"), null);
  const d = drag.begin(pt, "S-01");
  assert.equal(d.id, "S-01");
  drag.move(d, { x: 108.4, z: 295.2 });
  assert.equal(drag.end(d), true);
  assert.deepEqual(moves, [["onMoveSurface", "S-01", { dx: 8, dz: -5 }]]);
});
