import test from "node:test";
import assert from "node:assert/strict";
import { labelText, alertsOf } from "./siteLabels.js";

const hangar = { id: "H-02", name: "Montagem Super Tucano" };

test("selo do hangar: código, nome e alertas", () => {
  assert.equal(labelText(hangar, { low: 2, out: 1, unknown: 4 }), "H-02 · Montagem Super Tucano · 3 alertas");
  assert.equal(labelText(hangar, { low: 0, out: 1 }), "H-02 · Montagem Super Tucano · 1 alerta");
});

test("sem alertas o selo fica só com código e nome", () => {
  assert.equal(labelText(hangar, { low: 0, out: 0, unknown: 5 }), "H-02 · Montagem Super Tucano");
  assert.equal(labelText(hangar), "H-02 · Montagem Super Tucano");
});

test("alertas vêm do conteúdo do hangar", () => {
  const today = new Date().toISOString();
  const slots = [
    { code: "A", qty: 0, checkedAt: today },
    { code: "B", qty: 1, capacity: 10, checkedAt: today },
    { code: "C", qty: 9, capacity: 10, checkedAt: today },
  ];
  const b = { ...hangar, content: { kanbans: [{ id: "K-01", slots }] } };
  const counts = alertsOf(b);
  assert.equal(counts.out, 1);
  assert.equal(counts.low, 1);
  assert.equal(labelText(b, counts), "H-02 · Montagem Super Tucano · 2 alertas");
  assert.deepEqual(alertsOf({ ...hangar }), { full: 0, ok: 0, low: 0, out: 0, unknown: 0 });
});
