import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { makeFactory, makeHangar } from "../../domain/factory/factory.js";
import { addHangar, moveBuilding, updateBuilding } from "../../domain/factory/site.js";
import { initialLayout } from "../../domain/hangar/layout.js";
import { createSiteLayer } from "./createSiteLayer.js";

const twoHangars = () => addHangar(makeFactory([makeHangar(initialLayout)])).factory;

test("sync: mover ou girar só reposiciona; tamanho refaz só aquela casca", () => {
  const scene = new THREE.Scene();
  let f = twoHangars();
  const layer = createSiteLayer(scene, f);
  const a = layer.shellOf("H-01");
  const b = layer.shellOf("H-02");
  assert.ok(a && b);

  f = moveBuilding(f, "H-02", { x: 80, z: 0, rotation: 90 });
  layer.sync(f);
  assert.equal(layer.shellOf("H-02"), b);
  assert.equal(b.position.x, 80);
  assert.ok(Math.abs(b.rotation.y - Math.PI / 2) < 1e-9);

  f = updateBuilding(f, "H-02", { name: "Montagem Super Tucano" });
  layer.sync(f);
  assert.equal(layer.shellOf("H-02"), b, "renomear só redesenha o selo");
  assert.equal(layer.labels.spriteOf("H-02").userData.text, "H-02 · Montagem Super Tucano");

  f = updateBuilding(f, "H-02", { docks: 0 });
  layer.sync(f);
  assert.notEqual(layer.shellOf("H-02"), b);
  assert.equal(layer.shellOf("H-01"), a);
  layer.dispose();
  assert.equal(scene.children.length, 0);
});

test("sync remove a casca e o selo de um prédio apagado", () => {
  const scene = new THREE.Scene();
  const f = twoHangars();
  const layer = createSiteLayer(scene, f);
  layer.setSelected("H-02");
  layer.sync({ ...f, buildings: f.buildings.filter((x) => x.id !== "H-02") });
  assert.equal(layer.shellOf("H-02"), null);
  assert.deepEqual(layer.labels.ids(), ["H-01"]);
  assert.equal(layer.shells().length, 1);
  layer.dispose();
});
