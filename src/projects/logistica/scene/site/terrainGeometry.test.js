import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { TERRAIN_Y, buildTerrainGeometry } from "./terrainGeometry.js";

const tris = (g) => {
  const p = g.attributes.position.array;
  const out = [];
  for (let i = 0; i < p.length; i += 9)
    out.push({ x: (p[i] + p[i + 3] + p[i + 6]) / 3, y: (p[i + 1] + p[i + 4] + p[i + 7]) / 3, z: (p[i + 2] + p[i + 5] + p[i + 8]) / 3, i: i / 9 });
  return out;
};

const all = () => [
  { id: "S-01", kind: "road", width: 8, points: [[-50, 0], [0, 0], [0, 50]], closed: false },
  { id: "S-02", kind: "runway", x: 0, z: 200, rotation: 0, width: 1000, depth: 45 },
  { id: "S-03", kind: "taxiway", x: 0, z: 120, rotation: 0, width: 300, depth: 23 },
  { id: "S-04", kind: "pavement", x: 100, z: 0, rotation: 30, width: 60, depth: 40 },
  { id: "S-05", kind: "parking", x: -100, z: 0, rotation: 0, width: 40, depth: 30 },
];

test("terreno: camadas na ordem dos triângulos (pavimento < pista < rua < marcação)", () => {
  // a lista vem fora de ordem de propósito
  const g = buildTerrainGeometry(all());
  for (const k of ["position", "normal", "color"]) assert.ok(g.attributes[k], k);
  const list = tris(g);
  assert.ok(list.length > 0);
  // y médio de cada triângulo em sequência nunca desce: cada camada é desenhada depois da de baixo
  for (let i = 1; i < list.length; i++) assert.ok(list[i].y >= list[i - 1].y - 1e-9, `triângulo ${i}: ${list[i].y} < ${list[i - 1].y}`);
  const ys = new Set(list.map((t) => Math.round(t.y * 1000)));
  for (const y of [TERRAIN_Y.pavement, TERRAIN_Y.runway, TERRAIN_Y.road]) assert.ok(ys.has(Math.round(y * 1000)), `camada ${y}`);
  for (const y of [TERRAIN_Y.pavement, TERRAIN_Y.runway, TERRAIN_Y.road]) assert.ok(ys.has(Math.round((y + TERRAIN_Y.mark) * 1000)), `marcação ${y}`);
  // as normais apontam para cima
  const n = g.attributes.normal.array;
  for (let i = 1; i < n.length; i += 3) assert.equal(n[i], 1);
  g.dispose();
});

test("terreno: os triângulos ficam virados para cima (vistos de cima)", () => {
  const g = buildTerrainGeometry(all());
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i + 3] - p[i], az = p[i + 5] - p[i + 2];
    const bx = p[i + 6] - p[i], bz = p[i + 8] - p[i + 2];
    assert.ok(az * bx - ax * bz >= -1e-9, `triângulo ${i / 9} virado para baixo`);
  }
  g.dispose();
});

// triângulos de rua (sem as marcações) que cobrem o ponto (x, z)
const nearRoad = (g, x, z) => {
  const p = g.attributes.position.array;
  const hits = [];
  const side = (ax, az, bx, bz) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
  for (let i = 0; i < p.length; i += 9) {
    if (Math.abs(p[i + 1] - TERRAIN_Y.road) > 1e-6) continue;
    const s = [side(p[i], p[i + 2], p[i + 3], p[i + 5]), side(p[i + 3], p[i + 5], p[i + 6], p[i + 8]), side(p[i + 6], p[i + 8], p[i], p[i + 2])];
    if (s.every((v) => v >= 0) || s.every((v) => v <= 0)) hits.push(i / 9);
  }
  return hits;
};

test("anel fechado desenha o segmento de volta; rua aberta não", () => {
  const points = [[0, 0], [40, 0], [40, 40], [0, 40]];
  const closed = buildTerrainGeometry([{ id: "S-01", kind: "road", width: 8, points, closed: true }]);
  const open = buildTerrainGeometry([{ id: "S-01", kind: "road", width: 8, points, closed: false }]);
  // meio do segmento de volta (0,40) → (0,0)
  assert.ok(nearRoad(closed, 0, 20).length > 0);
  assert.equal(nearRoad(open, 0, 20).length, 0);
  // o miolo do anel fica grama
  assert.equal(nearRoad(closed, 20, 20).length, 0);
  closed.dispose();
  open.dispose();
});

test("sem peças: geometria vazia, sem erro", () => {
  for (const input of [[], undefined, null]) {
    const g = buildTerrainGeometry(input);
    assert.equal(g.attributes.position.count, 0);
    assert.ok(g.attributes.normal && g.attributes.color);
    g.dispose();
  }
});

test("peça selecionada fica puxada para o azul, sem triângulos a mais", () => {
  const list = [{ id: "S-04", kind: "pavement", x: 0, z: 0, rotation: 0, width: 20, depth: 20 }];
  const a = buildTerrainGeometry(list);
  const b = buildTerrainGeometry(list, { selectedId: "S-04" });
  assert.equal(a.attributes.position.count, b.attributes.position.count);
  const blueness = (g) => g.attributes.color.array[2] - g.attributes.color.array[0];
  assert.ok(blueness(b) > blueness(a));
  a.dispose();
  b.dispose();
});

test("giro segue a convenção de footprint", () => {
  // 90°: a largura (x local) passa para o eixo z do mundo
  const g = buildTerrainGeometry([{ id: "S-01", kind: "pavement", x: 10, z: 0, rotation: 90, width: 40, depth: 4 }]);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  assert.ok(Math.abs(max.x - min.x - 4) < 1e-6);
  assert.ok(Math.abs(max.z - min.z - 40) < 1e-6);
  g.dispose();
});

test("terreno: pista de terra e ponto de ônibus em y 0,01, sem piscar com o pavimento", () => {
  assert.equal(TERRAIN_Y.dirt_runway, 0.01);
  assert.equal(TERRAIN_Y.bus_stop, 0.01);
  // pista de terra sozinha: só a base (2 triângulos), sem marcação, cor de terra
  const dirt = buildTerrainGeometry([{ id: "S-08", kind: "dirt_runway", x: 0, z: 0, rotation: 0, width: 1800, depth: 30 }]);
  const dt = tris(dirt);
  assert.equal(dt.length, 2);
  for (const t of dt) assert.ok(Math.abs(t.y - 0.01) < 1e-9);
  const c = dirt.attributes.color.array;
  const earth = new THREE.Color("#b5774a");
  assert.ok(Math.hypot(c[0] - earth.r, c[1] - earth.g, c[2] - earth.b) < 1e-6, "cor de terra");
  dirt.dispose();
  // ponto de ônibus sobre o pavimento: base em 0,01 acima do pavimento, marcações amarelas em 0,015
  const list = [
    { id: "S-07", kind: "bus_stop", x: 0, z: 0, rotation: 0, width: 40, depth: 15 },
    { id: "S-05", kind: "pavement", x: 0, z: 0, rotation: 0, width: 60, depth: 40 },
    { id: "S-08", kind: "dirt_runway", x: 0, z: 100, rotation: 0, width: 1800, depth: 30 },
  ];
  const g = buildTerrainGeometry(list);
  const all = tris(g);
  for (let i = 1; i < all.length; i++) assert.ok(all[i].y >= all[i - 1].y - 1e-9, `triângulo ${i} fora de ordem`);
  const ys = all.map((t) => Math.round(t.y * 1000));
  assert.equal(ys.filter((y) => y === 0).length, 2, "pavimento");
  assert.equal(ys.filter((y) => y === 10).length, 4, "pista de terra e ponto de ônibus");
  const marks = all.filter((t) => Math.round(t.y * 1000) === 15);
  // faixa longitudinal + linhas a cada 15 m (x = -20, -5, 10) = 4 retângulos
  assert.equal(marks.length, 4 * 2);
  // tudo amarelo e na faixa a 3,5 m da borda +z (z de 4 a 7,5)
  const col = g.attributes.color.array;
  for (const t of marks) {
    assert.ok(t.z > 7.5 - 3.5 - 0.3 && t.z < 7.5, `marca em z ${t.z}`);
    const [r, gg, b] = [col[t.i * 9], col[t.i * 9 + 1], col[t.i * 9 + 2]];
    assert.ok(r > 0.6 && gg > 0.3 && b < 0.2, "amarela");
  }
  g.dispose();
});
