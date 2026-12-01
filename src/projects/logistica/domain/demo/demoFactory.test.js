import test from "node:test";
import assert from "node:assert/strict";
import { demoFactory } from "./demoFactory.js";
import { sanitizeFactory, layoutOf } from "../factory/factory.js";
import { canPlace, overlaps } from "../factory/site.js";
import { minHallFor } from "../hangar/hallSize.js";

test("demoFactory: dois hangares, sem perdas ao sanear", () => {
  const f = demoFactory();
  assert.deepEqual(f.buildings.map((b) => b.id), ["H-01", "H-02"]);
  assert.equal(f.buildings[0].name, "Montagem final KC-390");
  assert.equal(f.buildings[1].name, "Montagem Super Tucano");
  assert.equal(f.buildings[1].width, 50);
  assert.equal(f.buildings[1].depth, 36);
  assert.equal(f.buildings[1].content.kanbans.length, 2);
  const r = sanitizeFactory(JSON.parse(JSON.stringify(f)));
  assert.equal(r.dropped, 0);
  assert.equal(r.factory.buildings.length, 2);
});

test("demoFactory: sem colisão, 20 m entre os hangares", () => {
  const f = demoFactory();
  f.buildings.forEach((b) => assert.ok(canPlace(f, b.id, { x: b.x, z: b.z, rotation: b.rotation })));
  assert.equal(overlaps(f.buildings[0], f.buildings[1]), false);
  assert.equal(f.buildings[1].x - f.buildings[0].x - 30 - 25, 20);
});

test("demoFactory: o conteúdo do H-02 cabe no galpão", () => {
  const b = demoFactory().buildings[1];
  const min = minHallFor(layoutOf(b));
  assert.ok(min.width <= b.width && min.depth <= b.depth);
  assert.ok(b.content.areas.length >= 1);
});

test("demoFactory: H-01 sem estações do Super Tucano; H-02 com elas", () => {
  const [h1, h2] = demoFactory().buildings;
  assert.ok(!h1.content.areas.some((a) => a.id.startsWith("A-ST")));
  assert.ok(h1.content.areas.length >= 1);
  assert.ok(h2.content.areas.some((a) => a.id.startsWith("A-ST")));
});
