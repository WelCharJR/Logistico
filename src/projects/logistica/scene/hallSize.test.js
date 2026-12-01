import { test } from "node:test";
import assert from "node:assert/strict";
import { HALL_DEFAULT, hallBounds, hangarDoorWidth, minHallFor, sanitizeHall, wallCutaway } from "./hallSize.js";

test("docas: só duas, uma em cada lado, fora do portão do hangar", () => {
  for (const width of [40, 60, 100, 160]) {
    const b = hallBounds({ width, depth: 44 });
    assert.equal(b.docks.length, 2);
    assert.equal(b.docks[0], -b.docks[1]);
    // a doca (3,4 m + moldura) não encosta no portão central
    assert.ok(Math.abs(b.docks[0]) - 2.2 > b.hangarDoor.width / 2 + 0.5, "largura " + width);
  }
  const b = hallBounds(HALL_DEFAULT);
  assert.deepEqual([b.minX, b.maxX, b.minZ, b.maxZ], [-30, 30, -22, 22]);
  assert.deepEqual(b.docks, [-22, 22]);
});

test("portão do hangar: proporcional à largura, com limites", () => {
  assert.equal(hangarDoorWidth(60), 28);
  assert.equal(hangarDoorWidth(40), 18);
  assert.equal(hangarDoorWidth(160), 48);
  assert.equal(hallBounds(HALL_DEFAULT).hangarDoor.width, 28);
});

test("corte das paredes: some a que fica entre a câmera e o interior", () => {
  // câmera na frente-direita olhando para o fundo-esquerda
  const d = [-0.5, -0.85];
  assert.equal(wallCutaway("front", ...d), 0);
  assert.equal(wallCutaway("right", ...d), 0);
  assert.equal(wallCutaway("back", ...d), 1);
  assert.equal(wallCutaway("left", ...d), 1);
  // olhando reto para o fundo: as laterais ficam de pé
  assert.equal(wallCutaway("left", 0, -1), 1);
  assert.equal(wallCutaway("right", 0, -1), 1);
  assert.equal(wallCutaway("front", 0, -1), 0);
  // vista de cima (sem direção horizontal): tudo de pé
  assert.equal(wallCutaway("front", 0.05, 0.05), 1);
});

test("sanitizeHall e minHallFor", () => {
  // sanitizeHall aceita só números dentro dos limites e arredonda para par
  {
    assert.deepEqual(sanitizeHall(undefined), HALL_DEFAULT);
    assert.deepEqual(sanitizeHall({ width: "abc", depth: 9999 }), { width: HALL_DEFAULT.width, depth: 120 });
    assert.deepEqual(sanitizeHall({ width: 81, depth: 10 }), { width: 82, depth: 30 });
  }
  // minHallFor cobre kanbans, áreas e caminhos
  {
    const layout = {
      kanbans: [{ x: 35, z: -4 }],
      areas: [{ points: [{ x: 0, z: 0 }, { x: 2, z: 27 }] }],
      paths: [],
    };
    const min = minHallFor(layout);
    assert.ok(min.width >= 2 * 38);
    assert.ok(min.depth >= 2 * 28);
    assert.equal(min.width % 2, 0);
  }
});
