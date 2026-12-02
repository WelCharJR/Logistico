import test from "node:test";
import assert from "node:assert/strict";
import { fitModel, overBudget, TRIANGLE_BUDGET } from "./fitModel.js";

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const nearAll = (a, b, eps) => a.forEach((v, i) => near(v, b[i], eps));
const box = (min, max) => ({ min, max });

test("modelo gigante encolhe para caber, sem deformar", () => {
  const fit = fitModel(box([0, 0, 0], [6000, 1000, 4400]), { length: 60, width: 44, height: 10 });
  near(fit.scale, 0.01);
  near(fit.rotationY, 0);
  nearAll(fit.position, [-30, 0, -22], 1e-9);
});

test("modelo fora do centro e abaixo do chão é centralizado e assentado", () => {
  const fit = fitModel(box([100, -5, 50], [110, 5, 54]), { length: 10, width: 4, height: 10 });
  near(fit.scale, 1);
  nearAll(fit.position, [-105, 5, -52], 1e-9);
});

test("rotationY 90 troca comprimento e largura", () => {
  const b = box([0, 0, 0], [4, 10, 10]);
  const fit = fitModel(b, { length: 10, width: 4, height: 10 }, 90);
  near(fit.scale, 1);
  near(fit.rotationY, Math.PI / 2);
  // o centro (2, 5, 5) girado 90° vai para (5, 5, −2): a posição o leva de volta à origem
  nearAll(fit.position, [-5, 0, 2], 1e-9);
  // sem girar, o mesmo modelo precisa encolher (4 m de largura para 10 m de profundidade)
  near(fitModel(b, { length: 10, width: 4, height: 10 }).scale, 0.4);
});

test("eixo achatado fica fora do mínimo", () => {
  const fit = fitModel(box([0, 0, 0], [20, 0, 10]), { length: 10, width: 10, height: 5 });
  near(fit.scale, 0.5);
});

test("caixa vazia, NaN e fator fora de 1e-4…1e4 falham", () => {
  const t = { length: 10, width: 10, height: 10 };
  assert.equal(fitModel(box([1, 0, 0], [0, 1, 1]), t), null, "min > max");
  assert.equal(fitModel(box([Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]), t), null, "Box3 vazia");
  assert.equal(fitModel(box([0, NaN, 0], [1, 1, 1]), t), null, "NaN na caixa");
  assert.equal(fitModel(box([0, 0, 0], [1, 1, 1]), { length: NaN, width: 1, height: 1 }), null, "NaN no alvo");
  assert.equal(fitModel(box([0, 0, 0], [1, 1, 1]), t, NaN), null, "NaN no giro");
  assert.equal(fitModel(box([0, 0, 0], [0, 0, 0]), t), null, "caixa sem tamanho");
  assert.equal(fitModel(box([0, 0, 0], [1e6, 1e6, 1e6]), t), null, "fator 1e-5");
  assert.equal(fitModel(box([0, 0, 0], [1e-4, 1e-4, 1e-4]), t), null, "fator 1e5");
  assert.ok(fitModel(box([0, 0, 0], [1e5, 1e5, 1e5]), t), "fator 1e-4 ainda passa");
});

test("overBudget por categoria", () => {
  assert.deepEqual(TRIANGLE_BUDGET, { building: 50000, aircraft: 300000, unit: 20000 });
  assert.equal(overBudget("building", 50001), true);
  assert.equal(overBudget("building", 50000), false);
  assert.equal(overBudget("unit", 20000), false);
  assert.equal(overBudget("unit", 20001), true);
  assert.equal(overBudget("aircraft", 300001), true);
});
