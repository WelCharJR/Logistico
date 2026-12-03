import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { BUILDING_TYPES, makeBuilding } from "../../domain/factory/buildingTypes.js";
import { buildOtherShell } from "./buildOtherShell.js";
import { PLANT_SHELLS } from "./plantShellTypes.js";
import { MODEL_CATALOG, entryFor } from "../models/catalog.js";
import { COLORS } from "../core/theme.js";

const NEW_TYPES = Object.keys(BUILDING_TYPES).filter((t) => t !== "hangar");
const PLANT_TYPES = ["pintura", "fabrica_moveis", "subestacao", "monumento", "cobertura", "torre"];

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

test("casca de cada tipo (13): 1 malha, tamanho do prédio, cores diferentes entre tipos", () => {
  assert.equal(NEW_TYPES.length + 1, 13);
  assert.deepEqual(Object.keys(PLANT_SHELLS).sort(), [...PLANT_TYPES].sort());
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

test("cobertura 8 m de largura: só 4 pilares; raio horizontal a meia altura pelo centro não acerta nada", () => {
  const b = makeBuilding("cobertura", { id: "P-04", width: 8, depth: 10, height: 5 });
  const g = buildOtherShell(b);
  g.updateMatrixWorld(true);
  const [mesh] = meshesOf(g);
  // pilares: as faces que sobem mais de 1 m (a laje e o telhado são finos); cantos por (x, z)
  const p = mesh.geometry.attributes.position.array;
  const corners = new Set();
  for (let i = 0; i < p.length; i += 9) {
    const ys = [p[i + 1], p[i + 4], p[i + 7]];
    if (Math.max(...ys) - Math.min(...ys) <= 1) continue;
    for (let k = 0; k < 9; k += 3) corners.add(`${Math.round(p[i + k] * 100)},${Math.round(p[i + k + 2] * 100)}`);
  }
  // 4 pilares quadrados, 4 cantos cada
  assert.equal(corners.size, 4 * 4, `cantos de pilar: ${corners.size}`);
  const ray = new THREE.Raycaster(new THREE.Vector3(0, b.height / 2, -50), new THREE.Vector3(0, 0, 1));
  assert.equal(ray.intersectObject(g, true).length, 0);
  // e o telhado está lá: um raio de cima acerta
  const down = new THREE.Raycaster(new THREE.Vector3(0, 50, 0), new THREE.Vector3(0, -1, 0));
  const hit = down.intersectObject(g, true)[0];
  assert.ok(hit && Math.abs(hit.point.y - b.height) < 1e-6);
  g.dispose();
});

test("catálogo lista os tipos novos sem modelo", () => {
  for (const type of PLANT_TYPES) {
    assert.ok(MODEL_CATALOG[type], type);
    assert.equal(MODEL_CATALOG[type].url, null, type);
    assert.equal(entryFor({ type }), null, type);
  }
  assert.deepEqual(MODEL_CATALOG.monumento.size, BUILDING_TYPES.monumento.size);
});

// Vértices pintados com o azul da faixa (COLORS.blue).
const bandVertices = (mesh) => {
  const blue = new THREE.Color(COLORS.blue);
  const c = mesh.geometry.attributes.color.array;
  let n = 0;
  for (let i = 0; i < c.length; i += 3) if (Math.abs(c[i] - blue.r) + Math.abs(c[i + 1] - blue.g) + Math.abs(c[i + 2] - blue.b) < 1e-4) n++;
  return n;
};

test("faixa azul por cor de vértice nas cascas escolhidas, logo abaixo do beiral; ausente nas outras", () => {
  const banded = [makeBuilding("pintura", { id: "P-01" }), makeBuilding("fabrica_moveis", { id: "P-02" }), makeBuilding("servicos", { id: "P-03" }), makeBuilding("predio", { id: "P-04", width: 60, depth: 40, height: 10 })];
  for (const b of banded) {
    const g = buildOtherShell(b);
    const [mesh] = meshesOf(g);
    assert.equal(bandVertices(mesh), 96, b.type); // 4 placas sem tampa nem fundo (4 faces × 2 triângulos cada)
    const p = mesh.geometry.attributes.position.array;
    const blue = new THREE.Color(COLORS.blue);
    const c = mesh.geometry.attributes.color.array;
    const ys = [];
    for (let i = 0; i < c.length; i += 3) if (Math.abs(c[i] - blue.r) < 1e-4 && Math.abs(c[i + 2] - blue.b) < 1e-4) ys.push(p[i + 1]);
    const h = Math.max(...ys) - Math.min(...ys);
    assert.ok(h >= 1.9 && h <= 2.5, `${b.type} faixa de ${h} m`);
    g.dispose();
  }
  for (const type of ["escritorio", "refeitorio", "auditorio", "bombeiros", "subestacao", "monumento", "cobertura", "torre", "predio"]) {
    const g = buildOtherShell(makeBuilding(type, { id: "P-05" }));
    assert.equal(bandVertices(meshesOf(g)[0]), 0, type);
    g.dispose();
  }
});

test("faixa azul em placas: nenhuma face virada para cima nem azul por cima da planta (sem disputa com o telhado)", () => {
  const blue = new THREE.Color(COLORS.blue);
  for (const b of [makeBuilding("predio", { id: "P-04", width: 64, depth: 137, height: 10 }), makeBuilding("pintura", { id: "P-01" }), makeBuilding("fabrica_moveis", { id: "P-02" }), makeBuilding("servicos", { id: "P-03" })]) {
    const g = buildOtherShell(b);
    const [mesh] = meshesOf(g);
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const p = geo.attributes.position.array;
    const c = geo.attributes.color.array;
    const isBlue = (i) => Math.abs(c[i] - blue.r) + Math.abs(c[i + 1] - blue.g) + Math.abs(c[i + 2] - blue.b) < 1e-4;
    const hx = b.width / 2, hz = b.depth / 2;
    let up = 0, over = 0, n = 0;
    const a = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3();
    for (let t = 0; t < p.length; t += 9) {
      if (![t, t + 3, t + 6].every(isBlue)) continue;
      n++;
      a.fromArray(p, t);
      v.fromArray(p, t + 3).sub(a);
      w.fromArray(p, t + 6).sub(a);
      if (v.cross(w).normalize().y > 0.5) up++;
      for (const k of [t, t + 3, t + 6]) if (Math.abs(p[k]) < hx - 1 && Math.abs(p[k + 2]) < hz - 1) over++;
    }
    assert.ok(n > 0, b.type);
    assert.equal(up, 0, `${b.type}: ${up} triângulos azuis virados para cima`);
    assert.equal(over, 0, `${b.type}: azul por cima da planta`);
    g.dispose();
  }
});

test("torre: fuste fino, cabine no topo e uma malha", () => {
  const b = makeBuilding("torre", { id: "P-06", width: 8, depth: 8, height: 30 });
  const g = buildOtherShell(b);
  g.updateMatrixWorld(true);
  const [mesh] = meshesOf(g);
  assert.ok(mesh.geometry.attributes.position.count > 100);
  // a meia altura o fuste é estreito; perto do topo a cabine é larga
  const widthAt = (y) => {
    let w = 0;
    for (const x of [0.5, 1, 1.5, 2, 2.5, 3]) {
      const hit = new THREE.Raycaster(new THREE.Vector3(x, y, -50), new THREE.Vector3(0, 0, 1)).intersectObject(g, true).length;
      if (hit) w = x;
    }
    return w;
  };
  assert.ok(widthAt(15) <= 1.5, `fuste ${widthAt(15)}`);
  assert.ok(widthAt(27) >= 2.5, `cabine ${widthAt(27)}`);
  g.dispose();
});
