import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { LOD, lodFor, lodState, mergeByMaterial } from "./rackLod.js";

test("perto/longe com folga: não pisca na fronteira; peças de dentro só bem de perto", () => {
  let s = lodState(null, 50);
  assert.deepEqual(s, { near: false, contents: false });
  s = lodState(s, LOD.nearIn + 1); // entre as duas fronteiras: continua longe
  assert.equal(s.near, false);
  s = lodState(s, LOD.nearIn - 1);
  assert.deepEqual(s, { near: true, contents: false });
  s = lodState(s, LOD.nearOut - 1); // voltando: só sai de "perto" depois da segunda fronteira
  assert.equal(s.near, true);
  s = lodState(s, LOD.contentsIn - 1);
  assert.deepEqual(s, { near: true, contents: true });
  s = lodState(s, LOD.contentsOut - 1);
  assert.equal(s.contents, true);
  s = lodState(s, LOD.contentsOut + 1);
  assert.equal(s.contents, false);
  s = lodState(s, LOD.nearOut + 1);
  assert.deepEqual(s, { near: false, contents: false });
});

test("fundir por material: uma malha por material, na posição certa, sem estragar a geometria original", () => {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const a = new THREE.MeshBasicMaterial(), b = new THREE.MeshBasicMaterial();
  const at = (x) => new THREE.Matrix4().makeTranslation(x, 0, 0);
  const g = mergeByMaterial([{ geometry: box, material: a, matrix: at(0) }, { geometry: box, material: a, matrix: at(5) }, { geometry: box, material: b, matrix: at(-5) }]);
  assert.equal(g.children.length, 2);
  const merged = g.children.find((m) => m.material === a).geometry;
  merged.computeBoundingBox();
  assert.ok(Math.abs(merged.boundingBox.max.x - 5.5) < 1e-6 && Math.abs(merged.boundingBox.min.x + 0.5) < 1e-6);
  box.computeBoundingBox();
  assert.ok(Math.abs(box.boundingBox.max.x - 0.5) < 1e-6, "geometria original intacta");
});

test("limites pela quantidade de kanbans: poucos = detalhe total; muitos = simplifica mais perto", () => {
  const far = 200;
  assert.deepEqual(lodState(null, far, lodFor(3)), { near: true, contents: true }, "3 kanbans: sempre tudo");
  assert.deepEqual(lodState(null, far, lodFor(12)), { near: true, contents: true });
  const mid = lodFor(25), many = lodFor(120);
  assert.ok(mid.nearIn > lodFor(50).nearIn && lodFor(50).nearIn > many.nearIn, "quanto mais kanbans, mais cedo simplifica");
  assert.ok(mid.contentsIn > many.contentsIn);
  assert.equal(many, LOD);
  // a 40 m: com 25 kanbans ainda vê o conteúdo; com 120 não
  assert.equal(lodState(null, 40, mid).contents, true);
  assert.equal(lodState(null, 40, many).near, false);
});
