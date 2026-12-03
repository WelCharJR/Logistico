import { test } from "node:test";
import assert from "node:assert/strict";
import { HALL_DEFAULT, HALL_LIMITS, hallBounds, hangarDoorWidth, minHallFor, sanitizeHall, wallCutaway } from "./hallSize.js";

test("docas: só duas, uma em cada lado do letreiro, no fundo", () => {
  for (const width of [40, 60, 100, 160]) {
    const b = hallBounds({ width, depth: 44 });
    assert.equal(b.docks.length, 2);
    assert.equal(b.docks[0], -b.docks[1]);
    assert.ok(Math.abs(b.docks[0]) > 9, "longe do letreiro, largura " + width);
  }
  const b = hallBounds(HALL_DEFAULT);
  assert.deepEqual([b.minX, b.maxX, b.minZ, b.maxZ], [-30, 30, -22, 22]);
  assert.deepEqual(b.docks, [-22, 22]);
});

test("portão do hangar nas pontas: proporcional à profundidade, deixando 6 m de cada lado", () => {
  assert.equal(hangarDoorWidth(44), 30);
  assert.equal(hangarDoorWidth(30), 18);
  for (const depth of [30, 44, 56, 90, 120]) assert.ok(hangarDoorWidth(depth) <= depth - 12, "profundidade " + depth);
  assert.equal(hallBounds(HALL_DEFAULT).hangarDoor.width, 30);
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
    assert.deepEqual(sanitizeHall({ width: "abc", depth: 9999 }), { width: HALL_DEFAULT.width, depth: 200, height: 8.5 });
    assert.deepEqual(sanitizeHall({ width: 81, depth: 10 }), { width: 82, depth: 30, height: 8.5 });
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

test("docas e portões configuráveis: 0, 1 ou 2 docas; 1 doca fica à direita", () => {
  const half = HALL_DEFAULT.width / 2;
  assert.deepEqual(hallBounds(HALL_DEFAULT, { docks: 0 }).docks, []);
  assert.deepEqual(hallBounds(HALL_DEFAULT, { docks: 1 }).docks, [half - 8]);
  assert.deepEqual(hallBounds(HALL_DEFAULT, { docks: 2 }).docks, [-(half - 8), half - 8]);
  assert.deepEqual(hallBounds(HALL_DEFAULT).gates, { start: true, end: true });
  assert.deepEqual(hallBounds(HALL_DEFAULT, { gates: { start: false, end: true } }).gates, { start: false, end: true });
  assert.deepEqual(hallBounds(HALL_DEFAULT, { gates: { end: false } }).gates, { start: true, end: false });
});

test("HALL_LIMITS 300×200: sanitizeHall prende em 300 e 200", () => {
  assert.deepEqual(HALL_LIMITS, { width: [40, 300], depth: [30, 200], height: [6, 30] });
  assert.deepEqual(sanitizeHall({ width: 9999, depth: 9999 }), { width: 300, depth: 200, height: 8.5 });
});

test("altura do hangar: padrão 8,5 m, limite 6–30 m em passos de 0,5; portão cresce junto até 14 m", () => {
  assert.equal(HALL_DEFAULT.height, 8.5);
  assert.deepEqual(HALL_LIMITS.height, [6, 30]);
  assert.equal(sanitizeHall({ width: 60, depth: 44 }).height, 8.5);
  assert.equal(sanitizeHall({ width: 60, depth: 44, height: "x" }).height, 8.5);
  assert.equal(sanitizeHall({ width: 60, depth: 44, height: 2 }).height, 6);
  assert.equal(sanitizeHall({ width: 60, depth: 44, height: 99 }).height, 30);
  assert.equal(sanitizeHall({ width: 60, depth: 44, height: 12.3 }).height, 12.5);
  // portão: 6,2 m no hangar de 8,5 m (como antes), mais alto no hangar alto, sem passar de 14 m
  assert.equal(hallBounds({ width: 60, depth: 44 }).hangarDoor.height, 6.2);
  assert.equal(hallBounds({ width: 60, depth: 44 }).height, 8.5);
  assert.equal(hallBounds({ width: 60, depth: 44, height: 20 }).hangarDoor.height, 14);
  assert.equal(hallBounds({ width: 60, depth: 44, height: 12 }).hangarDoor.height, 9.7);
  for (const h of [6, 8.5, 12, 20, 30]) assert.ok(hallBounds({ width: 60, depth: 44, height: h }).hangarDoor.height <= h - 2, "altura " + h);
});
