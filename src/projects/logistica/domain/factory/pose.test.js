import test from "node:test";
import assert from "node:assert/strict";
import { toLocal, toWorld, viewToLocal, viewToWorld, entryPoint } from "./pose.js";

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} !≈ ${b}`);
const hangar = (over = {}) => ({ id: "h1", x: 0, z: 0, rotation: 0, width: 60, depth: 44, gates: { start: true, end: true }, docks: 2, ...over });

function lcg(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

test("toWorld e toLocal são inversos para giro qualquer", () => {
  const rnd = lcg(42);
  for (let i = 0; i < 200; i++) {
    const b = hangar({ x: (rnd() - 0.5) * 600, z: (rnd() - 0.5) * 600, rotation: rnd() * 720 - 360 });
    const p = { x: (rnd() - 0.5) * 200, z: (rnd() - 0.5) * 200 };
    const back = toLocal(b, toWorld(b, p));
    near(back.x, p.x);
    near(back.z, p.z);
  }
});

test("giro de 90° leva o eixo x local para -z do mundo", () => {
  const w = toWorld(hangar({ x: 100, rotation: 90 }), { x: 10, z: 0 });
  near(w.x, 100);
  near(w.z, -10);
});

test("viewToLocal e viewToWorld são inversos", () => {
  const rnd = lcg(7);
  for (let i = 0; i < 100; i++) {
    const b = hangar({ x: (rnd() - 0.5) * 300, z: (rnd() - 0.5) * 300, rotation: rnd() * 720 - 360 });
    const v = { angle: (rnd() - 0.5) * 2 * Math.PI, radius: 5 + rnd() * 50, x: (rnd() - 0.5) * 80, z: (rnd() - 0.5) * 80 };
    const back = viewToLocal(b, viewToWorld(b, v));
    near(back.angle, v.angle);
    near(back.x, v.x);
    near(back.z, v.z);
    assert.equal(back.radius, v.radius);
    assert.ok(back.angle >= -Math.PI && back.angle <= Math.PI);
  }
});

test("convenção do angle: câmera = alvo + (sin a, cos a)·raio; giro de 90° soma π/2 ao angle", () => {
  // Vista local no +x do hangar (angle = π/2) olhando para o centro; hangar girado 90° em (100,0).
  const b = hangar({ x: 100, rotation: 90 });
  const local = { angle: Math.PI / 2, radius: 10, x: 0, z: 0 };
  const world = viewToWorld(b, local);
  near(world.angle, Math.PI);
  const cam = (v) => ({ x: v.x + Math.sin(v.angle) * v.radius, z: v.z + Math.cos(v.angle) * v.radius });
  const cl = cam(local); // (10, 0) local
  const cw = cam(world);
  const expected = toWorld(b, cl); // (100, -10)
  near(cw.x, expected.x);
  near(cw.z, expected.z);
  near(world.x, 100);
  near(world.z, 0);
});

test("entryPoint escolhe o portão mais perto e cai na porta de pessoal sem portões", () => {
  const b = hangar();
  const r = entryPoint(b, { x: 200, z: 0 });
  near(r.x, 30);
  near(r.z, 0);
  near(r.facing, Math.PI / 2);
  const l = entryPoint(b, { x: -200, z: 0 });
  near(l.x, -30);
  near(l.facing, -Math.PI / 2);
  const f = entryPoint({ ...b, gates: { start: false, end: false } }, { x: 200, z: 0 });
  near(f.x, 0);
  near(f.z, 22);
  near(f.facing, 0);
  // só um portão: usa ele mesmo estando longe
  const only = entryPoint({ ...b, gates: { start: true, end: false } }, { x: 200, z: 0 });
  near(only.x, -30);
});

test("entryPoint com hangar girado devolve coordenadas do mundo e facing no mundo", () => {
  const b = hangar({ x: 100, rotation: 90 });
  // portão local +x vira -z no mundo: (100, -30)
  const r = entryPoint(b, { x: 100, z: -200 });
  near(r.x, 100);
  near(r.z, -30);
  near(Math.abs(r.facing), Math.PI);
});
