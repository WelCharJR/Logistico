import test from "node:test";
import assert from "node:assert/strict";
import { PLACE, alignTo, collisionAt, corners, rectsOverlap, segmentRectDistance } from "./placement.js";

const rect = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];

test("retângulo girado: cantos e sobreposição", () => {
  const c = corners({ x: 0, z: 0, rotation: 90, halfX: 2, halfZ: 1 });
  const xs = c.map((p) => Math.round(Math.abs(p.x) * 100) / 100),
    zs = c.map((p) => Math.round(Math.abs(p.z) * 100) / 100);
  assert.ok(xs.every((v) => v === 1) && zs.every((v) => v === 2), "girado 90°: largo vira fundo");
  assert.ok(rectsOverlap({ x: 0, z: 0 }, { x: 3, z: 0 }), "lado a lado colado sobrepõe");
  assert.ok(!rectsOverlap({ x: 0, z: 0 }, { x: 6, z: 0 }), "afastado não");
  assert.ok(!rectsOverlap({ x: 0, z: 0 }, { x: 0, z: 2 }), "fileira paralela com corredor não");
  assert.ok(rectsOverlap({ x: 0, z: 0 }, { x: 0, z: 2, rotation: 90 }), "girado atravessa");
  assert.equal(segmentRectDistance({ x: -10, z: 0 }, { x: 10, z: 0 }, { x: 0, z: 0 }), 0, "caminho atravessando");
  assert.ok(Math.abs(segmentRectDistance({ x: -10, z: 3 }, { x: 10, z: 3 }, { x: 0, z: 0 }) - (3 - PLACE.rackHalfZ)) < 1e-9);
});

test("colisão: outro kanban, estação e caminho; área comum e kanban encostado em corredor livres", () => {
  const layout = {
    kanbans: [{ id: "K-1", x: 0, z: 0, rotation: 0 }],
    areas: [
      { id: "A-st", type: "fuselage", aircraft: "tucano", points: rect(20, 20, 32, 26) },
      { id: "A-gen", type: "generic", points: rect(-30, 20, -20, 30) },
    ],
    paths: [{ id: "P-1", width: 2.4, points: [{ x: -40, z: -10 }, { x: 40, z: -10 }] }],
  };
  assert.deepEqual(collisionAt({ id: "K-9", x: 3, z: 0.5 }, layout), { kind: "kanban", id: "K-1" });
  assert.equal(collisionAt({ id: "K-1", x: 0, z: 0 }, layout), null, "não colide consigo mesmo");
  assert.equal(collisionAt({ id: "K-9", x: 0, z: 2 }, layout), null, "fileira paralela, corredor de 0,3 m");
  assert.deepEqual(collisionAt({ id: "K-9", x: 26, z: 23 }, layout), { kind: "area", id: "A-st" });
  assert.equal(collisionAt({ id: "K-9", x: -25, z: 25 }, layout), null, "área comum pode guardar kanbans");
  assert.deepEqual(collisionAt({ id: "K-9", x: 10, z: -10.5 }, layout), { kind: "path", id: "P-1" });
  assert.equal(collisionAt({ id: "K-9", x: 10, z: -12.5 }, layout), null, "ao lado do caminho, sem invadir");
});

test("alinhamento: encaixa no centro de outro kanban perto e devolve as guias", () => {
  const others = [{ x: 0, z: 0 }, { x: 10, z: 6 }];
  const a = alignTo({ x: 0.2, z: 6.3 }, others);
  assert.equal(a.x, 0);
  assert.equal(a.z, 6);
  assert.deepEqual(a.guides.map((g) => g.axis).sort(), ["x", "z"]);
  const gx = a.guides.find((g) => g.axis === "x");
  assert.ok(gx.from < 0 && gx.to > 6, "a guia vai de um kanban ao outro");
  const free = alignTo({ x: 4, z: 3 }, others);
  assert.deepEqual(free, { x: 4, z: 3, guides: [] }, "longe: posição livre, sem guias");
});
