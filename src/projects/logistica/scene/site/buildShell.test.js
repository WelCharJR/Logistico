import test from "node:test";
import assert from "node:assert/strict";
import { makeHangar } from "../../domain/factory/factory.js";
import { initialLayout } from "../../domain/hangar/layout.js";
import { buildShell } from "./buildShell.js";

const stats = (g) => {
  let meshes = 0,
    tris = 0;
  g.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  });
  return { meshes, tris };
};

test("casca de um hangar tem no máximo 12 meshes e 50 mil triângulos", () => {
  const g = buildShell(makeHangar(initialLayout));
  const { meshes, tris } = stats(g);
  assert.ok(meshes <= 12, meshes);
  assert.ok(tris <= 50_000, tris);
  g.dispose();
});

test("posição e giro vêm do prédio", () => {
  const b = makeHangar(initialLayout, { id: "H-02", x: 30, z: -10, rotation: 90 });
  const g = buildShell(b);
  assert.deepEqual([g.position.x, g.position.y, g.position.z], [30, 0, -10]);
  assert.ok(Math.abs(g.rotation.y - Math.PI / 2) < 1e-9);
  assert.equal(g.userData.buildingId, "H-02");
  g.dispose();
});

test("laje sai 1,2 m de cada lado e o telhado cobre a planta", () => {
  const b = makeHangar(initialLayout);
  const g = buildShell(b);
  let minX = Infinity, maxX = -Infinity, maxY = -Infinity, minY = Infinity;
  g.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    minX = Math.min(minX, bb.min.x); maxX = Math.max(maxX, bb.max.x);
    minY = Math.min(minY, bb.min.y); maxY = Math.max(maxY, bb.max.y);
  });
  assert.ok(minX <= -b.width / 2 - 1.2 + 1e-6);
  assert.ok(maxX >= b.width / 2 + 1.2 - 1e-6);
  assert.ok(maxY > 8.5);
  assert.ok(minY < 0);
  g.dispose();
});

test("hangar sem portões e docas continua dentro do orçamento", () => {
  const b = { ...makeHangar(initialLayout), gates: { start: false, end: false }, docks: 0 };
  const g = buildShell(b);
  assert.ok(stats(g).meshes <= 12);
  g.dispose();
});

test("o telhado é uma malha própria com role roof, material próprio e acima das paredes", () => {
  const g = buildShell(makeHangar(initialLayout));
  const roofs = [];
  const others = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    (o.userData.role === "roof" ? roofs : others).push(o);
  });
  assert.equal(roofs.length, 1);
  assert.ok(others.every((m) => m.material !== roofs[0].material));
  roofs[0].geometry.computeBoundingBox();
  assert.ok(roofs[0].geometry.boundingBox.min.y > 8);
  assert.ok(stats(g).meshes <= 12);
  g.dispose();
});

test("faixa azul da fachada na malha opaca do hangar: 4 placas de 6,2 a 8,3 m nas quatro faces", async () => {
  const THREE = await import("three");
  const { COLORS } = await import("../core/theme.js");
  const g = buildShell(makeHangar(initialLayout));
  const meshes = [];
  g.traverse((o) => o.isMesh && meshes.push(o));
  const opaque = meshes.find((m) => !m.material.transparent && !m.userData.role && !m.material.map);
  const blue = new THREE.Color(COLORS.blue);
  const p = opaque.geometry.attributes.position.array;
  const c = opaque.geometry.attributes.color.array;
  const pts = [];
  for (let i = 0; i < c.length; i += 3)
    if (Math.abs(c[i] - blue.r) + Math.abs(c[i + 1] - blue.g) + Math.abs(c[i + 2] - blue.b) < 1e-4 && p[i + 1] > 6.1 && p[i + 1] < 8.31) pts.push([p[i], p[i + 1], p[i + 2]]);
  const ys = pts.map((v) => v[1]);
  assert.ok(Math.abs(Math.min(...ys) - 6.2) < 1e-3 && Math.abs(Math.max(...ys) - 8.3) < 1e-3);
  // as quatro faces: a faixa chega às bordas da casca em x e em z, por fora da parede
  const box = new THREE.Box3().setFromBufferAttribute(opaque.geometry.attributes.position);
  const xs = pts.map((v) => v[0]);
  const zs = pts.map((v) => v[2]);
  assert.ok(Math.min(...xs) <= box.min.x + 1.5 && Math.max(...xs) >= box.max.x - 1.5);
  assert.ok(Math.min(...zs) <= box.min.z + 1.5 && Math.max(...zs) >= box.max.z - 1.5);
  // placas, não caixa: um raio de cima no centro não acerta azul entre 6,2 e 8,3 m
  const hits = new THREE.Raycaster(new THREE.Vector3(0, 8.2, 0), new THREE.Vector3(0, -1, 0)).intersectObject(opaque);
  assert.ok(hits.every((h) => h.point.y < 6.2 || h.point.y > 8.3));
  g.dispose();
});

test("hangar de 20 m: paredes, telhado e faixa azul pela altura do hangar; portão de 14 m; mesma contagem de malhas", async () => {
  const THREE = await import("three");
  const { COLORS } = await import("../core/theme.js");
  const { facadeBandOf } = await import("./buildShell.js");
  assert.deepEqual(facadeBandOf(8.5, 6.2), [6.2, 8.3]);
  assert.deepEqual(facadeBandOf(20, 14), [17.3, 19.8]);
  const low = buildShell(makeHangar(initialLayout));
  const tall = buildShell(makeHangar({ ...initialLayout, hall: { width: 60, depth: 44, height: 20 } }));
  assert.equal(stats(tall).meshes, stats(low).meshes);
  const meshes = [];
  tall.traverse((o) => o.isMesh && meshes.push(o));
  const roof = meshes.find((m) => m.userData.role === "roof");
  roof.geometry.computeBoundingBox();
  assert.ok(roof.geometry.boundingBox.min.y > 20 && roof.geometry.boundingBox.max.y < 21);
  const opaque = meshes.find((m) => !m.material.transparent && !m.userData.role && !m.material.map);
  opaque.geometry.computeBoundingBox();
  assert.ok(opaque.geometry.boundingBox.max.y >= 20 && opaque.geometry.boundingBox.max.y < 20.5, String(opaque.geometry.boundingBox.max.y));
  const blue = new THREE.Color(COLORS.blue);
  const p = opaque.geometry.attributes.position.array;
  const c = opaque.geometry.attributes.color.array;
  const ys = [];
  for (let i = 0; i < c.length; i += 3)
    if (Math.abs(c[i] - blue.r) + Math.abs(c[i + 1] - blue.g) + Math.abs(c[i + 2] - blue.b) < 1e-4 && p[i + 1] > 17.2 && p[i + 1] < 19.81) ys.push(p[i + 1]);
  assert.ok(ys.length >= 32 && Math.abs(Math.min(...ys) - 17.3) < 1e-3 && Math.abs(Math.max(...ys) - 19.8) < 1e-3);
  // o portão cresceu junto: viga azul do topo do portão entre 14 e 14,6 m
  let beam = 0;
  for (let i = 0; i < c.length; i += 3) if (Math.abs(c[i] - blue.r) + Math.abs(c[i + 1] - blue.g) + Math.abs(c[i + 2] - blue.b) < 1e-4 && Math.abs(p[i + 1] - 14.6) < 1e-3) beam++;
  assert.ok(beam > 0);
  low.dispose();
  tall.dispose();
});
