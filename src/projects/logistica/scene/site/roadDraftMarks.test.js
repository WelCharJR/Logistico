import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createRoadDraftMarks } from "./roadDraftMarks.js";

// Área da faixa (triângulos na altura da faixa, sem os discos dos pontos, que ficam mais acima).
function stripArea(mesh) {
  const p = mesh.geometry.attributes.position.array;
  const y = Math.min(...p.filter((_, i) => i % 3 === 1));
  let area = 0;
  for (let i = 0; i < p.length; i += 9) {
    if (p[i + 1] !== y) continue;
    area += Math.abs((p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]) - (p[i + 6] - p[i]) * (p[i + 5] - p[i + 2])) / 2;
  }
  return area;
}

test("rascunho de rua: faixa sem sobreposição na curva; vazio esconde (nenhuma chamada parada)", () => {
  const parent = new THREE.Group();
  const marks = createRoadDraftMarks(parent);
  assert.equal(marks.mesh.visible, false);
  marks.set({ points: [[0, 0], [10, 0]], hover: [10, 10], width: 4, closed: false });
  assert.equal(marks.mesh.visible, true);
  // dois retângulos 10 × 4 em L (76 m² sem a sobreposição de 4), duas pontas e a junta de fora
  // (polígonos de passo π/10 no lugar dos arcos)
  const fan = (sweep) => Math.ceil(sweep / (Math.PI / 10) - 1e-9) * 0.5 * 4 * Math.sin(sweep / Math.ceil(sweep / (Math.PI / 10) - 1e-9));
  const expected = 76 + 2 * fan(Math.PI) + fan(Math.PI / 2);
  assert.ok(Math.abs(stripArea(marks.mesh) - expected) < 1e-3, `${stripArea(marks.mesh)} ≠ ${expected}`);
  marks.set({ points: [[0, 0]], hover: null, width: 8, closed: false });
  assert.equal(marks.mesh.visible, true, "um ponto só: o disco do ponto");
  marks.set(null);
  assert.equal(marks.mesh.visible, false);
  marks.dispose();
  assert.equal(parent.children.length, 0);
});
