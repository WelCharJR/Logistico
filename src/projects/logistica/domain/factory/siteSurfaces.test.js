import test from "node:test";
import assert from "node:assert/strict";
import { addSurface, addRoad, moveSurface, updateSurface, removeSurface, surfaceAt } from "./siteSurfaces.js";
import { makeFactory, makeHangar } from "./factory.js";
import { makeBuilding } from "./buildingTypes.js";

const base = () => makeFactory([makeHangar({ kanbans: [], areas: [], paths: [], hall: { width: 60, depth: 44 } })]);

test("addSurface: tamanho do tipo, centrado na grade, ids S-NN", () => {
  const a = addSurface(base(), "pavement", { x: 10.4, z: -3.6 });
  assert.equal(a.id, "S-01");
  assert.deepEqual(a.factory.site.surfaces[0], { id: "S-01", kind: "pavement", x: 10, z: -4, width: 60, depth: 40, rotation: 0 });
  assert.equal(addSurface(a.factory, "parking").id, "S-02");
  assert.equal(addSurface(base(), "road"), null);
});

test("addRoad passa pelo sanitize e recusa rua inválida", () => {
  assert.equal(addRoad(base(), { points: [[0, 0]], closed: false, width: 8 }), null);
  const r = addRoad(base(), { points: [[0.2, 0], [10, 0]], closed: false, width: 99 });
  assert.equal(r.factory.site.surfaces[0].width, 30);
});

test("surfaceAt: prédio não conta, rua vence retângulo, rua fina pega até meia largura + 2 m", () => {
  let f = base();
  f = { ...f, buildings: [...f.buildings, { ...makeBuilding("predio", { id: "P-01", name: "P" }), x: 200, z: 0 }] };
  f = addSurface(f, "pavement", { x: 0, z: 0 }).factory;
  assert.equal(surfaceAt(f, { x: 200, z: 0 }), null);
  f = addRoad(f, { points: [[-20, 0], [20, 0]], closed: false, width: 8 }).factory;
  assert.equal(surfaceAt(f, { x: 0, z: 5.9 }), "S-02");
  assert.equal(surfaceAt(f, { x: 0, z: 6.1 }), "S-01");
  assert.equal(surfaceAt(f, { x: 0, z: -15 }), "S-01");
  f = addSurface(f, "runway", { x: 0, z: 0 }).factory;
  assert.equal(surfaceAt(f, { x: 0, z: 5 }), "S-02");
  assert.equal(surfaceAt(f, { x: 0, z: 10 }), "S-03");
  assert.equal(surfaceAt(f, { x: 0, z: -15 }), "S-03");
  f = addSurface(f, "pavement", { x: 700, z: 0 }).factory;
  f = addSurface(f, "pavement", { x: 700, z: 0 }).factory;
  assert.equal(surfaceAt(f, { x: 700, z: 0 }), "S-05");
});

test("surfaceAt: anel conta o segmento de volta", () => {
  const f = addRoad(base(), { points: [[0, 0], [40, 0], [40, 40]], closed: true, width: 8 }).factory;
  assert.equal(surfaceAt(f, { x: 20, z: 20 }), "S-01");
  assert.equal(surfaceAt(addRoad(base(), { points: [[0, 0], [40, 0], [40, 40]], closed: false, width: 8 }).factory, { x: 20, z: 20 }), null);
});

test("moveSurface desloca a rua inteira e gira só retângulos", () => {
  const r = addRoad(base(), { points: [[0, 0], [10, 0]], closed: false, width: 8 }).factory;
  const m = moveSurface(r, "S-01", { dx: 5, dz: -2, rotation: 90 });
  assert.deepEqual(m.site.surfaces[0].points, [[5, -2], [15, -2]]);
  assert.equal(m.site.surfaces[0].rotation, undefined);
  const p = addSurface(base(), "pavement", { x: 0, z: 0 }).factory;
  const q = moveSurface(p, "S-01", { dx: 3, dz: 4, rotation: 100 }).site.surfaces[0];
  assert.deepEqual([q.x, q.z, q.rotation], [3, 4, 100]);
  assert.equal(moveSurface(p, "S-01", { dx: 1, dz: 0 }).site.surfaces[0].rotation, 0);
  assert.equal(moveSurface(p, "X", { dx: 1, dz: 0 }), null);
});

test("updateSurface recusa anel com 2 pontos; muda largura e fecha anel", () => {
  const two = addRoad(base(), { points: [[0, 0], [10, 0]], closed: false, width: 8 }).factory;
  assert.equal(updateSurface(two, "S-01", { closed: true }), null);
  assert.equal(updateSurface(two, "S-01", { width: 2 }).site.surfaces[0].width, 4);
  const three = addRoad(base(), { points: [[0, 0], [10, 0], [10, 10]], closed: false, width: 8 }).factory;
  assert.equal(updateSurface(three, "S-01", { closed: true }).site.surfaces[0].closed, true);
  const p = addSurface(base(), "pavement").factory;
  const u = updateSurface(p, "S-01", { width: 1, depth: 100 }).site.surfaces[0];
  assert.deepEqual([u.width, u.depth, u.id], [4, 100, "S-01"]);
});

test("removeSurface", () => {
  const p = addSurface(base(), "pavement").factory;
  assert.deepEqual(removeSurface(p, "S-01").site.surfaces, []);
  assert.equal(removeSurface(p, "S-09"), null);
});

test("moveSurface recusa NaN e devolve o retângulo à grade de 1 m", () => {
  const p = addSurface(base(), "pavement", { x: 0, z: 0 }).factory;
  assert.equal(moveSurface(p, "S-01", { dx: NaN, dz: 0 }), null);
  assert.equal(moveSurface(p, "S-01", { dx: 1, dz: Infinity }), null);
  assert.equal(moveSurface(p, "S-01", { dx: 1, dz: 0, rotation: NaN }), null);
  const q = moveSurface(p, "S-01", { dx: 2.4, dz: -1.6 }).site.surfaces[0];
  assert.deepEqual([q.x, q.z, q.rotation], [2, -2, 0]);
  const r = addRoad(base(), { points: [[0, 0], [10, 0]], closed: false, width: 8 }).factory;
  assert.equal(moveSurface(r, "S-01", { dx: NaN, dz: 1 }), null);
  assert.deepEqual(moveSurface(r, "S-01", { dx: 0.6, dz: 0 }).site.surfaces[0].points, [[1, 0], [11, 0]]);
});

test("surfaceAt: ponto de ônibus vence pavimento; rua vence pista de terra", () => {
  let f = base();
  f = addSurface(f, "pavement", { x: 0, z: 0 }).factory;
  f = addSurface(f, "bus_stop", { x: 0, z: 0 }).factory;
  assert.equal(surfaceAt(f, { x: 0, z: 0 }), "S-02");
  f = addSurface(f, "dirt_runway", { x: 500, z: 0 }).factory;
  assert.equal(surfaceAt(f, { x: 500, z: 0 }), "S-03");
  f = addRoad(f, { points: [[400, 0], [600, 0]], closed: false, width: 8 }).factory;
  assert.equal(surfaceAt(f, { x: 500, z: 0 }), "S-04");
});
