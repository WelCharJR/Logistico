import test from "node:test";
import assert from "node:assert/strict";
import { HISTORY, emptyHistory, record, redo, undo } from "./history.js";

test("desfazer e refazer: passos, agrupamento de mudanças rápidas e limite", () => {
  let h = emptyHistory();
  h = record(h, "A", 0); // A -> B
  h = record(h, "B", 1000); // B -> C
  let r = undo(h, "C");
  assert.equal(r.layout, "B");
  r = undo(r.history, "B");
  assert.equal(r.layout, "A");
  assert.equal(undo(r.history, "A"), null, "nada mais para desfazer");
  r = redo(r.history, "A");
  assert.equal(r.layout, "B");
  r = redo(r.history, "B");
  assert.equal(r.layout, "C");
  assert.equal(redo(r.history, "C"), null);
  // mudança nova depois de desfazer apaga o "refazer"
  const back = undo(h, "C");
  const branched = record(back.history, "B", 5000);
  assert.equal(branched.future.length, 0);
  // digitar rápido: um passo só (volta ao estado antes da primeira letra)
  let t = emptyHistory();
  t = record(t, "nome", 0);
  t = record(t, "nome X", 200);
  t = record(t, "nome XY", 400);
  assert.equal(t.past.length, 1);
  assert.equal(undo(t, "nome XYZ").layout, "nome");
  // depois de uma pausa vira outro passo; desfazer encerra o agrupamento
  t = record(t, "nome XYZ", 400 + HISTORY.coalesceMs + 1);
  assert.equal(t.past.length, 2);
  // limite
  let big = emptyHistory();
  for (let i = 0; i < HISTORY.limit + 10; i++) big = record(big, i, i * 1000);
  assert.equal(big.past.length, HISTORY.limit);
  assert.equal(big.past[0], 10, "descarta os mais antigos");
});
