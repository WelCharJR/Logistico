import * as THREE from "three";
import { createSiteShells } from "./siteShells.js";
import { createTerrainLayer } from "./terrainLayer.js";
import { createSiteLabels, alertsOf } from "./siteLabels.js";
import { createSiteMarks } from "./siteMarks.js";
import { buildingBounds, siteBounds } from "../../domain/factory/site.js";
import { surfacesOf } from "../../domain/factory/surfaces.js";
import { defaultModels } from "../models/loadModel.js";

// Camada do pátio: gramado, terreno (ruas, pista, pavimentos), casca de cada prédio, selos, seleção
// e fantasma de arrasto.
// Entra em qualquer THREE.Scene (nesta entrega no palco do pátio; na próxima, no mundo do hangar).
// models: catálogo e carregador dos modelos 3D das cascas (os testes injetam um falso).
// showAlerts: número de alertas nos selos dos hangares (o pátio liga pelo botão "Mostrar alertas";
// o pátio em volta do hangar fica como antes, com alertas).
const GRASS = { top: "#8dbb6c", side: "#7a6a52", thickness: 1.4, corner: 10 };

const boundsKey = (r) => [r.minX, r.maxX, r.minZ, r.maxZ].join("|");
const toRad = (deg) => ((deg ?? 0) * Math.PI) / 180;

// Gramado como uma maquete: retângulo de cantos arredondados com uma borda de terra.
function grassGeometry({ minX, maxX, minZ, maxZ }) {
  const w = maxX - minX;
  const d = maxZ - minZ;
  const r = Math.min(GRASS.corner, w / 4, d / 4);
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -d / 2);
  shape.lineTo(w / 2 - r, -d / 2);
  shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  shape.lineTo(w / 2, d / 2 - r);
  shape.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  shape.lineTo(-w / 2 + r, d / 2);
  shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  shape.lineTo(-w / 2, -d / 2 + r);
  shape.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
  const g = new THREE.ExtrudeGeometry(shape, { depth: GRASS.thickness, bevelEnabled: false, curveSegments: 6 });
  // forma no plano xy, extrudada em +z: deitar (topo em y = 0) e levar ao centro do terreno
  g.rotateX(Math.PI / 2);
  g.translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  return g;
}

const NO_ALERTS = {};

export function createSiteLayer(scene, factory, { models = defaultModels, showAlerts = true } = {}) {
  let alertsOn = showAlerts;
  const root = new THREE.Group();
  root.name = "site";
  scene.add(root);

  const grassMats = [
    new THREE.MeshStandardMaterial({ color: GRASS.top, roughness: 0.95 }),
    new THREE.MeshStandardMaterial({ color: GRASS.side, roughness: 1 }),
  ];
  const grass = new THREE.Mesh(new THREE.BufferGeometry(), grassMats);
  grass.receiveShadow = true;
  grass.userData.ground = true;
  grass.position.y = -0.02; // abaixo do topo da laje (y = 0), sem z-fighting
  grass.renderOrder = -2; // primeiro o gramado, depois o terreno (que não grava profundidade)
  root.add(grass);
  let grassKey = null;
  let bounds = null;
  let onlyBuildings = null;

  const terrain = createTerrainLayer(root);
  let surfaces = [];
  let surfaceId = null; // peça de terreno selecionada
  let preview = null; // { id, dx, dz, rotation? } durante o arrasto de uma peça
  let previewed = { from: null, key: null, list: [] };
  // Peças como devem aparecer: com a do arrasto deslocada (lista guardada para não refazer à toa).
  const shownSurfaces = () => {
    if (!preview) return surfaces;
    const key = JSON.stringify(preview);
    if (previewed.from !== surfaces || previewed.key !== key) {
      const { id, dx, dz, rotation } = preview;
      const list = surfaces.map((s) => {
        if (s.id !== id) return s;
        if (s.kind === "road") return { ...s, points: s.points.map(([x, z]) => [x + dx, z + dz]) };
        return { ...s, x: s.x + dx, z: s.z + dz, rotation: rotation ?? s.rotation };
      });
      previewed = { from: surfaces, key, list };
    }
    return previewed.list;
  };
  const drawTerrain = () => terrain.sync(shownSurfaces(), surfaceId);

  const shells = createSiteShells(root, models);
  const buildings = new Map(); // id -> prédio da última sincronização
  const labels = createSiteLabels(root);
  const marks = createSiteMarks(root);
  let selectedId = null;
  let draggingId = null; // casca em arrasto: o sync não mexe na posição dela

  const refreshSelection = () => {
    const b = buildings.get(selectedId);
    const shell = shells.get(selectedId);
    if (!b || !shell) return marks.select(null);
    marks.select({ width: b.width, depth: b.depth, x: shell.position.x, z: shell.position.z, rotation: THREE.MathUtils.radToDeg(shell.rotation.y) });
  };

  const api = {
    root,
    // Recria só as cascas cujo prédio mudou de forma; o selo só redesenha se o nome ou os alertas
    // mudaram; mover ou girar só reposiciona. O terreno só é refeito quando as peças mudam.
    sync(next) {
      const nextBounds = siteBounds(next);
      if (boundsKey(nextBounds) !== grassKey) {
        grassKey = boundsKey(nextBounds);
        grass.geometry.dispose();
        grass.geometry = grassGeometry(nextBounds);
      }
      bounds = nextBounds;
      onlyBuildings = buildingBounds(next);
      surfaces = surfacesOf(next);
      if (surfaceId && !surfaces.some((s) => s.id === surfaceId)) surfaceId = null;
      if (preview && !surfaces.some((s) => s.id === preview.id)) preview = null;
      drawTerrain();
      const seen = new Set();
      for (const b of next.buildings) {
        seen.add(b.id);
        buildings.set(b.id, b);
        const group = shells.ensure(b);
        labels.set(b, alertsOn ? alertsOf(b) : NO_ALERTS);
        labels.setHidden(b.id, shells.isHidden(b.id));
        if (b.id === draggingId) {
          labels.move(b.id, group.position.x, group.position.z);
          continue;
        }
        group.position.set(b.x ?? 0, 0, b.z ?? 0);
        group.rotation.y = toRad(b.rotation);
      }
      for (const id of shells.ids()) {
        if (seen.has(id)) continue;
        shells.forget(id);
        labels.remove(id);
        buildings.delete(id);
      }
      if (selectedId && !shells.has(selectedId)) selectedId = null;
      if (draggingId && !shells.has(draggingId)) {
        draggingId = null;
        marks.ghost(null);
      }
      labels.setSelected(selectedId);
      refreshSelection();
    },
    // Liga ou desliga o número de alertas em todos os selos (só redesenha os que mudam).
    setShowAlerts(on) {
      alertsOn = !!on;
      for (const b of buildings.values()) labels.set(b, alertsOn ? alertsOf(b) : NO_ALERTS);
    },
    // Telhado de um prédio: 1 opaco, entre 0 e 1 translúcido, 0 invisível. Reaplicado se a casca for refeita.
    setRoofOpacity: (id, a) => shells.setRoofOpacity(id, a),
    // Esconde a casca e o selo de um prédio (ex.: o prédio em que se entrou). Sobrevive ao sync.
    setHidden(id, hidden) {
      shells.setHidden(id, hidden);
      labels.setHidden(id, shells.isHidden(id));
    },
    shellOf: (id) => shells.get(id),
    // Arrasto em andamento (id ou null): enquanto durar, sync não reposiciona essa casca.
    setDragging(id) {
      draggingId = id && shells.has(id) ? id : null;
    },
    dragging: () => draggingId,
    shells: () => shells.groups(),
    buildingOf: (id) => buildings.get(id) ?? null,
    // Pátio inteiro (prédios e terreno): gramado, câmera e névoa.
    bounds: () => bounds,
    // Só os prédios: a sombra.
    buildingBounds: () => onlyBuildings,
    grass,
    terrain: terrain.mesh,
    labels,
    // Prédio ou peça de terreno; o contorno azul é só para prédios (a peça fica azulada no desenho).
    setSelected(id) {
      selectedId = id && shells.has(id) ? id : null;
      labels.setSelected(selectedId);
      refreshSelection();
      api.surfaceSelected(!selectedId && surfaces.some((s) => s.id === id) ? id : null);
    },
    surfaceSelected(id) {
      surfaceId = id && surfaces.some((s) => s.id === id) ? id : null;
      drawTerrain();
    },
    // Arrasto de uma peça: redesenha o terreno com ela deslocada (null volta ao normal).
    previewSurface(id, offset) {
      preview = id && offset ? { id, dx: offset.dx ?? 0, dz: offset.dz ?? 0, rotation: offset.rotation } : null;
      drawTerrain();
    },
    // Põe a casca (e o selo e a marca de seleção) numa pose, sem mexer na fábrica: usado no arrasto.
    place(id, { x, z, rotation }) {
      const shell = shells.get(id);
      if (!shell) return;
      shell.position.set(x, 0, z);
      if (rotation !== undefined) shell.rotation.y = toRad(rotation);
      labels.move(id, x, z);
      if (id === selectedId) refreshSelection();
    },
    // Fantasma do arrasto: pegada verde (cabe) ou vermelha (colide) na pose encaixada; null esconde.
    setGhost(id, pose, valid) {
      const b = buildings.get(id);
      if (!id || !pose || !b) return marks.ghost(null);
      marks.ghost({ width: b.width, depth: b.depth, x: pose.x, z: pose.z, rotation: pose.rotation ?? b.rotation }, valid);
    },
    // Quadro: selos com tamanho fixo na tela e escondidos de longe.
    update(camera, viewportHeight) {
      labels.update(camera, viewportHeight);
    },
    dispose() {
      shells.dispose();
      terrain.dispose();
      labels.dispose();
      marks.dispose();
      grass.geometry.dispose();
      grassMats.forEach((m) => m.dispose());
      scene.remove(root);
    },
  };
  api.sync(factory);
  return api;
}
