import test from "node:test";
import assert from "node:assert/strict";
import { ORBIT, releaseGoal, trackVelocity, velocityOf } from "./orbitMomentum.js";

test("embalo ao soltar: segue a velocidade do gesto e para se o dedo parou", () => {
  // arrasto de 0,01 rad a cada 16 ms (0,000625 rad/ms)
  let samples = [];
  for (let t = 0; t <= 160; t += 16) samples = trackVelocity(samples, 0.01, t);
  assert.ok(samples.every((s) => 160 - s.time <= ORBIT.window), "guarda só a janela recente");
  const v = velocityOf(samples, 160);
  assert.ok(Math.abs(v - 0.01 / 16) < 1e-6, "velocidade " + v);
  // destino = velocidade / damping: a câmera sai na velocidade do gesto
  const goal = releaseGoal(1, v);
  assert.ok(Math.abs((goal - 1) * ORBIT.damping - v * 1000) < 1e-9);
  // segurou parado antes de soltar: sem embalo
  assert.equal(velocityOf(samples, 160 + ORBIT.window + 1), 0);
  assert.equal(releaseGoal(1, 0), 1);
  // gesto muito rápido: o embalo tem limite
  assert.equal(releaseGoal(0, 1), ORBIT.maxCoast);
  assert.equal(releaseGoal(0, -1), -ORBIT.maxCoast);
});
