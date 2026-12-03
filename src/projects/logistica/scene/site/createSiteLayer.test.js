import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { makeFactory, makeHangar } from "../../domain/factory/factory.js";
import { addBuilding, addHangar, buildingBounds, moveBuilding, siteBounds, updateBuilding } from "../../domain/factory/site.js";
import { addRoad, addSurface } from "../../domain/factory/siteSurfaces.js";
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

const withTerrain = () => {
  let f = twoHangars();
  f = addBuilding(f, "refeitorio").factory;
  f = addSurface(f, "pavement", { x: 0, z: -150 }).factory;
  f = addRoad(f, { points: [[-40, -120], [40, -120], [40, -80]], width: 8 }).factory;
  return f;
};
const terrainMeshes = (root) => {
  const list = [];
  root.traverse((o) => o.isMesh && o.receiveShadow && !o.castShadow && !o.userData.ground && list.push(o));
  return list;
};

test("createSiteLayer: prédio não-hangar usa a casca nova; terreno é uma malha só", () => {
  const scene = new THREE.Scene();
  let f = withTerrain();
  const layer = createSiteLayer(scene, f);
  const other = f.buildings.find((b) => b.type === "refeitorio");
  const shell = layer.shellOf(other.id);
  let meshes = 0;
  shell.traverse((o) => o.isMesh && meshes++);
  assert.equal(meshes, 1, "a casca nova tem uma malha só");
  assert.ok(layer.shellOf("H-01").children.length > 1, "o hangar continua com a casca de hangar");
  const terrain = terrainMeshes(layer.root);
  assert.equal(terrain.length, 1);
  const [mesh] = terrain;
  assert.equal(mesh.renderOrder, -1);
  assert.equal(layer.grass.renderOrder, -2);
  assert.equal(mesh.material.depthWrite, false);
  assert.equal(mesh.material.polygonOffset, true);
  const raycaster = new THREE.Raycaster(new THREE.Vector3(0, 50, -150), new THREE.Vector3(0, -1, 0));
  assert.equal(raycaster.intersectObject(mesh).length, 0, "o terreno não pega raio");

  // mexer só num prédio não refaz o terreno
  const geo = mesh.geometry;
  f = moveBuilding(f, "H-02", { x: 120, z: 0, rotation: 0 });
  layer.sync(f);
  assert.equal(mesh.geometry, geo);
  // a seleção de uma peça refaz o terreno e não usa o contorno de prédio
  layer.setSelected("S-01");
  assert.notEqual(mesh.geometry, geo);
  assert.equal(layer.root.getObjectByName("site-marks").children[0].visible, false, "contorno azul só para prédios");
  layer.setSelected(other.id);
  assert.equal(layer.root.getObjectByName("site-marks").children[0].visible, true);
  layer.dispose();
  assert.equal(scene.children.length, 0);
});

test("previewSurface desloca a peça no desenho sem mexer na fábrica; buildingBounds só prédios", () => {
  const scene = new THREE.Scene();
  const f = withTerrain();
  const layer = createSiteLayer(scene, f);
  const [mesh] = terrainMeshes(layer.root);
  mesh.geometry.computeBoundingBox();
  const before = mesh.geometry.boundingBox.clone();
  layer.previewSurface("S-01", { dx: 0, dz: -300 });
  mesh.geometry.computeBoundingBox();
  assert.ok(mesh.geometry.boundingBox.min.z < before.min.z - 200);
  layer.sync(f); // o sync no meio do arrasto mantém o deslocamento
  mesh.geometry.computeBoundingBox();
  assert.ok(mesh.geometry.boundingBox.min.z < before.min.z - 200);
  layer.previewSurface("S-01", null);
  mesh.geometry.computeBoundingBox();
  assert.ok(Math.abs(mesh.geometry.boundingBox.min.z - before.min.z) < 1e-6);
  assert.deepEqual(layer.buildingBounds(), buildingBounds(f));
  assert.deepEqual(layer.bounds(), siteBounds(f));
  layer.dispose();
});

test("sync sem terreno não refaz a malha vazia a cada vez", () => {
  const scene = new THREE.Scene();
  let f = twoHangars();
  const layer = createSiteLayer(scene, f);
  const g = layer.terrain.geometry;
  f = moveBuilding(f, "H-02", { x: 90, z: 0, rotation: 0 });
  layer.sync(f);
  layer.sync({ ...f });
  assert.equal(layer.terrain.geometry, g);
  assert.equal(layer.terrain.visible, false);
  layer.dispose();
});

// Carregador falso: cada url tem uma promessa controlada pelo teste; o modelo é uma caixa 2×2×2.
function fakeModels() {
  const pending = new Map(); // url -> { resolve, promise }
  const done = new Map(); // url -> template | null
  const geometry = new THREE.BoxGeometry(2, 2, 2);
  const material = new THREE.MeshStandardMaterial();
  const models = {
    entryFor: (b) => (b.model ? { key: b.model, url: "/m/" + b.model + ".glb", size: [10, 10, 10], rotationY: 0, category: "building" } : null),
    load(url) {
      if (!pending.has(url)) {
        let resolve;
        const promise = new Promise((r) => (resolve = r)).then((t) => (done.set(url, t), t));
        pending.set(url, { resolve, promise });
      }
      return pending.get(url).promise;
    },
    cached: (url) => done.get(url),
    place(template, entry, target) {
      const g = new THREE.Group();
      g.add(template.clone());
      g.scale.setScalar(Math.min(target.length, target.width, target.height) / 2);
      return g;
    },
  };
  const arrive = async (url, ok = true) => {
    const tpl = ok ? new THREE.Mesh(geometry, material) : null;
    pending.get(url).resolve(tpl);
    await pending.get(url).promise;
    await new Promise((r) => setTimeout(r, 0));
  };
  return { models, arrive, pending, geometry };
}

const modelOf = (shell) => shell.children.find((o) => o.userData.role === "model") ?? null;
const codeShown = (shell) => shell.children.filter((o) => o.userData.role !== "model").every((o) => o.visible);
const withModels = () => {
  let f = twoHangars();
  f = addBuilding(f, "refeitorio").factory; // P-01
  f = addBuilding(f, "escritorio").factory; // P-02
  const set = { "H-02": "torto", "P-01": "torto", "P-02": "quebrado" };
  return { ...f, buildings: f.buildings.map((b) => (set[b.id] ? { ...b, model: set[b.id] } : b)) };
};

test("createSiteLayer: modelo troca a casca; falha mantém o código; chegada tardia é ignorada", async () => {
  const scene = new THREE.Scene();
  const fake = fakeModels();
  let f = withModels();
  const layer = createSiteLayer(scene, f, { models: fake.models });
  assert.deepEqual([...fake.pending.keys()], ["/m/torto.glb", "/m/quebrado.glb"], "um pedido por url");
  assert.equal(modelOf(layer.shellOf("H-01")), null);
  assert.ok(codeShown(layer.shellOf("P-01")), "antes de chegar, a casca em código");

  await fake.arrive("/m/torto.glb");
  for (const id of ["H-02", "P-01"]) {
    const shell = layer.shellOf(id);
    assert.ok(modelOf(shell), id + " recebe o modelo");
    assert.ok(shell.children.filter((o) => o.userData.role !== "model").every((o) => !o.visible), id + " esconde o código");
  }
  const p1 = layer.shellOf("P-01");
  assert.equal(modelOf(p1).scale.x, 3.5, "encaixe no alvo do prédio (refeitório 40 × 30 × 7)");

  await fake.arrive("/m/quebrado.glb", false);
  assert.equal(modelOf(layer.shellOf("P-02")), null, "falha mantém o código");
  assert.ok(codeShown(layer.shellOf("P-02")));

  // redimensionar com o modelo em cache troca na hora, sem um quadro em código
  f = updateBuilding(f, "P-01", { height: 9 });
  layer.sync(f);
  const p1b = layer.shellOf("P-01");
  assert.notEqual(p1b, p1);
  assert.ok(modelOf(p1b), "modelo já no novo grupo");
  assert.equal(p1.parent, null);

  // o dispose da casca não descarta a geometria do modelo
  let disposed = false;
  fake.geometry.addEventListener("dispose", () => (disposed = true));
  layer.sync({ ...f, buildings: f.buildings.filter((b) => b.id !== "P-01") });
  layer.dispose();
  assert.equal(disposed, false);
});

test("createSiteLayer: modelo que chega depois de apagar, redimensionar ou descartar não entra", async () => {
  const scene = new THREE.Scene();
  const fake = fakeModels();
  let f = withModels();
  const layer = createSiteLayer(scene, f, { models: fake.models });
  const oldP1 = layer.shellOf("P-01");
  f = updateBuilding(f, "P-01", { height: 9 }); // refaz a casca antes de o modelo chegar
  f = { ...f, buildings: f.buildings.filter((b) => b.id !== "H-02") }; // apaga H-02
  layer.sync(f);
  const before = oldP1.children.length;
  await fake.arrive("/m/torto.glb");
  assert.equal(oldP1.children.length, before, "a casca antiga não ganha filho");
  assert.equal(layer.shellOf("H-02"), null);
  assert.ok(modelOf(layer.shellOf("P-01")), "a casca nova (que pediu de novo) recebe");

  const scene2 = new THREE.Scene();
  const fake2 = fakeModels();
  const layer2 = createSiteLayer(scene2, withModels(), { models: fake2.models });
  const shells = layer2.shells();
  layer2.dispose();
  await fake2.arrive("/m/torto.glb");
  assert.ok(shells.every((s) => !modelOf(s)), "camada descartada: nada entra");
  assert.equal(scene2.children.length, 0);
  layer.dispose();
});

test("roof fade num prédio com modelo volta à casca em código", async () => {
  const scene = new THREE.Scene();
  const fake = fakeModels();
  const layer = createSiteLayer(scene, withModels(), { models: fake.models });
  await fake.arrive("/m/torto.glb");
  const shell = layer.shellOf("H-02");
  const roof = roofOf(shell);
  layer.setRoofOpacity("H-02", 0.4);
  assert.equal(modelOf(shell).visible, false, "no voo, o modelo some");
  assert.ok(codeShown(shell), "e a casca em código volta");
  assert.equal(roof.material.opacity, 0.4);
  layer.setRoofOpacity("H-02", 0);
  assert.equal(roof.visible, false);
  assert.equal(modelOf(shell).visible, false);
  layer.setRoofOpacity("H-02", 1);
  assert.equal(modelOf(shell).visible, true, "a = 1 volta ao modelo");
  assert.ok(shell.children.filter((o) => o.userData.role !== "model").every((o) => !o.visible));
  assert.equal(roof.material.opacity, 1);
  layer.dispose();
});

test("sem modelo no catálogo, a casca não muda (url null em tudo)", () => {
  const scene = new THREE.Scene();
  const layer = createSiteLayer(scene, withModels());
  for (const id of ["H-01", "H-02", "P-01", "P-02"]) assert.equal(modelOf(layer.shellOf(id)), null);
  layer.dispose();
});

test("alertas nos selos: showAlerts false esconde o número; setShowAlerts liga e desliga em todos os hangares", () => {
  const today = new Date().toISOString();
  const slots = [{ code: "A", qty: 0, checkedAt: today }];
  const base = twoHangars();
  const f = { ...base, buildings: base.buildings.map((b) => ({ ...b, content: { ...b.content, kanbans: [{ id: "K-01", name: "", x: 0, z: 0, rotation: 0, slots }] } })) };
  const scene = new THREE.Scene();
  const layer = createSiteLayer(scene, f, { showAlerts: false });
  const texts = () => ["H-01", "H-02"].map((id) => layer.labels.spriteOf(id).userData.text);
  assert.deepEqual(texts(), ["H-01 · Hangar 1", "H-02 · Hangar 2"]);
  layer.setShowAlerts(true);
  assert.ok(texts().every((t) => t.endsWith("· 1 alerta")), texts().join(" / "));
  layer.sync(f);
  assert.ok(texts().every((t) => t.endsWith("· 1 alerta")));
  layer.setShowAlerts(false);
  assert.deepEqual(texts(), ["H-01 · Hangar 1", "H-02 · Hangar 2"]);
  layer.dispose();
  // sem a opção (pátio em volta do hangar): como antes, com alertas
  const inside = createSiteLayer(new THREE.Scene(), f);
  assert.ok(inside.labels.spriteOf("H-01").userData.text.endsWith("· 1 alerta"));
  inside.dispose();
});
