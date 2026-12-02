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

const roofOf = (shell) => {
  let r = null;
  shell.traverse((o) => {
    if (o.userData.role === "roof") r = o;
  });
  return r;
};

test("setRoofOpacity muda só o telhado daquele prédio e sobrevive ao sync", () => {
  const scene = new THREE.Scene();
  let f = twoHangars();
  const layer = createSiteLayer(scene, f);
  const r1 = roofOf(layer.shellOf("H-01"));
  const r2 = roofOf(layer.shellOf("H-02"));
  layer.setRoofOpacity("H-02", 0.5);
  assert.equal(r2.material.transparent, true);
  assert.equal(r2.material.opacity, 0.5);
  assert.equal(r2.material.depthWrite, false);
  assert.equal(r1.material.transparent, false);
  assert.equal(r1.material.opacity, 1);
  layer.setRoofOpacity("H-02", 0);
  assert.equal(r2.visible, false);
  layer.setRoofOpacity("H-02", 1);
  assert.equal(r2.visible, true);
  assert.equal(r2.material.transparent, false);
  assert.equal(r2.material.depthWrite, true);

  layer.setRoofOpacity("H-02", 0.3);
  f = updateBuilding(f, "H-02", { docks: 0 }); // refaz a casca
  layer.sync(f);
  const r2b = roofOf(layer.shellOf("H-02"));
  assert.notEqual(r2b, r2);
  assert.equal(r2b.material.opacity, 0.3);
  assert.equal(r2b.material.transparent, true);
  layer.dispose();
});

test("setHidden esconde casca e selo, e o sync respeita", () => {
  const scene = new THREE.Scene();
  let f = twoHangars();
  const layer = createSiteLayer(scene, f);
  layer.setHidden("H-02", true);
  assert.equal(layer.shellOf("H-02").visible, false);
  assert.equal(layer.labels.spriteOf("H-02").visible, false);
  assert.equal(layer.shellOf("H-01").visible, true);
  f = updateBuilding(f, "H-02", { docks: 0 });
  layer.sync(f);
  assert.equal(layer.shellOf("H-02").visible, false);
  layer.update(new THREE.PerspectiveCamera(50, 1, 1, 2000), 900);
  assert.equal(layer.labels.spriteOf("H-02").visible, false, "update não reexibe o selo");
  layer.setHidden("H-02", false);
  layer.update(new THREE.PerspectiveCamera(50, 1, 1, 2000), 900);
  assert.equal(layer.shellOf("H-02").visible, true);
  assert.equal(layer.labels.spriteOf("H-02").visible, true);
  layer.dispose();
});
