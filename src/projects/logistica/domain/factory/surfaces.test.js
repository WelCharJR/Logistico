import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeSurface, sanitizeSurfaces, surfacesOf, SURFACE_LAYERS, MAX_SURFACES, ROAD, SURFACE_MIN } from "./surfaces.js";

test("rua: pontos na grade, repetidos tirados, closed exige 3 pontos, largura presa", () => {
  const r = sanitizeSurface({ kind: "road", points: [[0.4, 0], [0.4, 0], [10.6, 0]], closed: true, width: 50 });
  assert.deepEqual(r.points, [[0, 0], [11, 0]]);
  assert.equal(r.closed, false);
  assert.equal(r.width, 30);
  assert.equal(sanitizeSurface({ kind: "road", points: [[0, 0], [5, 5], [9, 0]], closed: true, width: 1 }).closed, true);
  assert.equal(sanitizeSurface({ kind: "road", points: [[0, 0], [5, 5], [9, 0]] }).width, ROAD.width);
  assert.equal(sanitizeSurface({ kind: "road", points: [[0, 0], [0.2, 0.1]] }), null);
  assert.equal(sanitizeSurface({ kind: "road", points: [[0, 0], [NaN, 3]] }), null);
});
test("retângulos: pista até 5000×60, demais até 800×800, mínimo 4", () => {
  const base = { x: 1, z: 2, rotation: 5 };
  const a = sanitizeSurface({ ...base, kind: "runway", width: 9999, depth: 999 });
  assert.deepEqual([a.width, a.depth], [5000, 60]);
  const b = sanitizeSurface({ ...base, kind: "pavement", width: 9999, depth: 1 });
  assert.deepEqual([b.width, b.depth], [800, SURFACE_MIN]);
  assert.deepEqual(sanitizeSurface({ ...base, kind: "taxiway" }).width, 300);
  assert.equal(sanitizeSurface({ ...base, x: NaN, kind: "parking", width: 9, depth: 9 }), null);
  assert.equal(sanitizeSurface({ kind: "lago", x: 0, z: 0, rotation: 0 }), null);
  assert.equal(sanitizeSurface(null), null);
});
test("mais de 500 peças: excesso descartado e contado; id repetido ou ausente ganha o próximo", () => {
  const mk = (id) => ({ id, kind: "pavement", x: 0, z: 0, rotation: 0, width: 10, depth: 10 });
  const list = Array.from({ length: MAX_SURFACES + 3 }, (_, i) => mk(`S-${i}`));
  const r = sanitizeSurfaces(list);
  assert.equal(r.surfaces.length, MAX_SURFACES);
  assert.equal(r.dropped, 3);
  const d = sanitizeSurfaces([mk("S-01"), mk("S-01"), mk(undefined), { kind: "x" }]);
  assert.deepEqual(d.surfaces.map((s) => s.id), ["S-01", "S-02", "S-03"]);
  assert.equal(d.dropped, 1);
});
test("surfacesOf tolera fábrica sem site.surfaces", () => {
  assert.deepEqual(surfacesOf({ site: { ground: "grass" } }), []);
  assert.deepEqual(surfacesOf({ site: { surfaces: [1] } }), [1]);
});
test("pista e pista de terra até 5000×60; ponto de ônibus até 800×800", () => {
  const base = { x: 0, z: 0, rotation: 0 };
  for (const kind of ["runway", "dirt_runway"]) {
    const s = sanitizeSurface({ ...base, kind, width: 9999, depth: 999 });
    assert.deepEqual([s.width, s.depth], [5000, 60]);
  }
  assert.deepEqual(sanitizeSurface({ ...base, kind: "dirt_runway" }).width, 1800);
  const bus = sanitizeSurface({ ...base, kind: "bus_stop" });
  assert.deepEqual([bus.width, bus.depth], [40, 15]);
  assert.deepEqual(sanitizeSurface({ ...base, kind: "bus_stop", width: 9999, depth: 9999 }).width, 800);
});
test("SURFACE_LAYERS: pista de terra e ponto de ônibus na camada da pista", () => {
  assert.deepEqual(SURFACE_LAYERS, [["pavement", "parking"], ["runway", "taxiway", "dirt_runway", "bus_stop"], ["road"]]);
});
