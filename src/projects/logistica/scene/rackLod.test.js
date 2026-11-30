import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { LOD, lodState, mergeByMaterial } from "./rackLod.js";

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
