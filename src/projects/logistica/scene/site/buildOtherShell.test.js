import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { BUILDING_TYPES, makeBuilding } from "../../domain/factory/buildingTypes.js";
import { buildOtherShell } from "./buildOtherShell.js";

const NEW_TYPES = Object.keys(BUILDING_TYPES).filter((t) => t !== "hangar");

const meshesOf = (g) => {
  const list = [];
  g.traverse((o) => o.isMesh && list.push(o));
  return list;
};

const averageColor = (mesh) => {
  const c = mesh.geometry.attributes.color;
  const sum = [0, 0, 0];
  for (let i = 0; i < c.count; i++) for (let k = 0; k < 3; k++) sum[k] += c.array[i * 3 + k];
  return sum.map((s) => s / c.count);
};

test("casca de cada tipo novo: 1 malha, tamanho do prédio, cores diferentes entre tipos", () => {
  assert.equal(NEW_TYPES.length, 6);
  const colors = [];
  for (const type of NEW_TYPES) {
    const b = makeBuilding(type, { id: "P-01", name: type, x: 12, z: -7, rotation: 90 });
    const g = buildOtherShell(b);
    const meshes = meshesOf(g);
    assert.equal(meshes.length, 1, type);
    const [mesh] = meshes;
    assert.ok(mesh.geometry.attributes.color, type);
    assert.equal(mesh.material.vertexColors, true);
    assert.equal(mesh.castShadow, true);
    assert.equal(mesh.receiveShadow, true);
    mesh.geometry.computeBoundingBox();
    const size = mesh.geometry.boundingBox.getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - b.width) < 1e-6, `${type} largura ${size.x}`);
    assert.ok(Math.abs(size.y - b.height) < 1e-6, `${type} altura ${size.y}`);
    assert.ok(Math.abs(size.z - b.depth) < 1e-6, `${type} profundidade ${size.z}`);
    assert.ok(mesh.geometry.boundingBox.min.y >= 0, "a laje fica acima do terreno");
    assert.equal(g.userData.buildingId, "P-01");
    assert.deepEqual([g.position.x, g.position.z], [12, -7]);
    assert.ok(Math.abs(g.rotation.y - Math.PI / 2) < 1e-9);
    assert.equal(typeof g.dispose, "function");
    colors.push({ type, c: averageColor(mesh) });
    g.dispose();
  }
  for (let i = 0; i < colors.length; i++)
    for (let j = i + 1; j < colors.length; j++) {
      const d = Math.hypot(...colors[i].c.map((v, k) => v - colors[j].c[k]));
      assert.ok(d > 0.03, `${colors[i].type} e ${colors[j].type} com a mesma cor (${d})`);
    }
});

test("casca segue as medidas do prédio (redimensionado)", () => {
  const b = makeBuilding("escritorio", { id: "P-02", width: 60, depth: 50, height: 30 });
  const g = buildOtherShell(b);
  const [mesh] = meshesOf(g);
  mesh.geometry.computeBoundingBox();
  const size = mesh.geometry.boundingBox.getSize(new THREE.Vector3());
  assert.deepEqual([size.x, size.y, size.z].map((v) => Math.round(v * 1000) / 1000), [60, 30, 50]);
  g.dispose();
});

test("tipo desconhecido usa a casca de prédio genérico sem erro", () => {
  const g = buildOtherShell({ id: "P-03", type: "xyz", width: 10, depth: 10, height: 5, x: 0, z: 0, rotation: 0 });
  assert.equal(meshesOf(g).length, 1);
  g.dispose();
});
