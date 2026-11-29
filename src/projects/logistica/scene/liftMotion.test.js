import test from "node:test";
import assert from "node:assert/strict";
import { INTRO, LIFT, fallY, introDelays, introDropY, introOrder, introRiseY, lift, liftY } from "./liftMotion.js";

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

test("pegar sobe rápido; soltar cai com um quique baixo e para no chão", () => {
  const up = lift("up", 0, 0);
  near(liftY(up, 0), 0);
  assert.ok(liftY(up, LIFT.upMs / 3) > LIFT.height * 0.6, "ease-out: sobe logo no começo");
  near(liftY(up, LIFT.upMs), LIFT.height);
  near(liftY(up, 5000), LIFT.height, 1e-9); // segura no alto enquanto arrasta
  const down = lift("down", LIFT.height, 0);
  near(liftY(down, 0), LIFT.height);
  const ys = Array.from({ length: 60 }, (_, i) => liftY(down, i * 8));
  assert.ok(ys.every((y) => y >= 0 && y <= LIFT.height + 1e-9), "nunca entra no chão nem passa do alto");
  assert.equal(liftY(down, LIFT.downMs + 1), 0);
  // um quique só, baixo
  let bounces = 0;
  for (let i = 1; i < ys.length - 1; i++) if (ys[i] > ys[i - 1] + 1e-9 && ys[i] >= ys[i + 1] - 1e-9 && ys[i] > 0) bounces++;
  assert.ok(bounces <= 1);
  const afterContact = ys.filter((_, i) => i * 8 > LIFT.downMs * LIFT.contact);
  assert.ok(Math.max(...afterContact) <= LIFT.height * LIFT.bounce + 1e-9, "quique baixo");
  // soltou no meio da subida: cai da altura em que estava, e mais rápido
  const half = lift("down", LIFT.height / 4, 0);
  assert.equal(liftY(half, LIFT.downMs * 0.6), 0, "de mais baixo chega antes");
  assert.equal(fallY(-1, 2), 2);
});

test("abertura: áreas sobem do chão, kanbans caem do alto, em sequência curta", () => {
  near(introRiseY(0), INTRO.riseFrom);
  assert.ok(introRiseY(INTRO.riseMs / 3) > INTRO.riseFrom / 3, "sobe rápido (ease-out)");
  near(introRiseY(INTRO.riseMs), 0);
  near(introDropY(0), INTRO.dropFrom);
  assert.equal(introDropY(INTRO.dropMs), 0);
  // atrasos: primeiro em 0, crescentes, com teto total mesmo com muitos itens
  const few = introDelays(3, 80);
  assert.equal(few[0], 0);
  assert.ok(few[1] > 60 && few[2] > few[1]);
  const many = introDelays(120, 50);
  assert.ok(Math.max(...many) <= INTRO.maxSpread + 5, "120 kanbans não demoram mais");
  assert.ok(many.every((d, i) => i === 0 || d >= many[i - 1] - 3), "ordem mantida");
  assert.deepEqual(introDelays(1, 50), [0]);
  assert.deepEqual(introDelays(0, 50), []);
  // ordem: varre o galpão de um canto ao outro
  const order = introOrder([{ x: 10, z: 0 }, { x: -10, z: 0 }, { x: 0, z: 0 }], (a) => a.x, (a) => a.z);
  assert.deepEqual(order.map((a) => a.x), [-10, 0, 10]);
});
