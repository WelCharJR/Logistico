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
