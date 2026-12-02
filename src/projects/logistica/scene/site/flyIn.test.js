import test from "node:test";
import assert from "node:assert/strict";
import { ENTRY_RADIUS, SITE_FLIGHT_MS, entryView, flyIn, flyOut } from "./flyIn.js";

const vec = (x = 0, y = 0, z = 0) => ({ x, y, z, set(a, b, c) { Object.assign(this, { x: a, y: b, z: c }); return this; }, copy(o) { return this.set(o.x, o.y, o.z); } });
const fakeStage = (view, camera) => ({
  controls: { angle: view.angle, angleGoal: view.angle, radius: view.radius, radiusGoal: view.radius, target: vec(view.x, 0, view.z), targetGoal: vec(view.x, 0, view.z) },
  camera: { position: camera },
  flight: null,
});
const fakeLayer = () => {
  const roofs = [];
  return { roofs, setRoofOpacity: (id, a) => roofs.push([id, a]) };
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);

const hangar = { id: "H-01", x: 0, z: 0, rotation: 0, width: 60, depth: 44, gates: { start: true, end: true }, docks: 2 };

test("entryView: portão mais perto, raio 18 e voltado para dentro", () => {
  const v = entryView(hangar, { x: 80, z: 5 });
  near(v.x, 30);
  near(v.z, 0);
  near(v.angle, Math.PI / 2);
  assert.equal(v.radius, ENTRY_RADIUS);
});

test("flyIn: 900 ms do ponto atual até o portão, telhado de 1 a 0, onDone com a vista final", () => {
  const stage = fakeStage({ angle: 0.63, radius: 120, x: 10, z: 10 }, { x: 80, y: 60, z: 90 });
  const layer = fakeLayer();
  let done = null;
  flyIn(stage, layer, hangar, { onDone: (v) => (done = v) });
  assert.ok(stage.flight);
  stage.flight.update(1000);
  near(stage.controls.radius, 120);
  assert.deepEqual(layer.roofs.at(-1), ["H-01", 1]);
  stage.flight.update(1000 + SITE_FLIGHT_MS / 2);
  assert.equal(done, null);
  const mid = layer.roofs.at(-1)[1];
  assert.ok(mid > 0 && mid < 1);
  stage.flight.update(1000 + SITE_FLIGHT_MS);
  assert.equal(stage.flight, null);
  near(stage.controls.radius, ENTRY_RADIUS);
  near(stage.controls.target.x, 30);
  near(stage.controls.radiusGoal, ENTRY_RADIUS); // meta igual ao valor: sem amortecer depois
  assert.deepEqual(layer.roofs.at(-1), ["H-01", 0]);
  near(done.x, 30);
});

test("flyOut: do portão até a vista anterior, telhado de 0 a 1", () => {
  const from = { angle: Math.PI / 2, radius: 18, x: 30, z: 0 };
  const to = { angle: 0.63, radius: 100, x: 0, z: 0 };
  const stage = fakeStage(from, { x: 0, y: 0, z: 0 });
  const layer = fakeLayer();
  let finished = false;
  flyOut(stage, layer, hangar, from, to, { onDone: () => (finished = true) });
  assert.deepEqual(layer.roofs[0], ["H-01", 0]);
  stage.flight.update(0);
  stage.flight.update(SITE_FLIGHT_MS + 5);
  assert.ok(finished);
  near(stage.controls.angle, 0.63);
  near(stage.controls.radius, 100);
  assert.deepEqual(layer.roofs.at(-1), ["H-01", 1]);
});
