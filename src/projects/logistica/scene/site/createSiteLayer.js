import * as THREE from "three";
import { buildShell } from "./buildShell.js";
import { createSiteLabels, alertsOf } from "./siteLabels.js";
import { createSiteMarks } from "./siteMarks.js";
import { siteBounds } from "../../domain/factory/site.js";

// Camada do pátio: gramado, casca de cada hangar, selos, seleção e fantasma de arrasto.
// Entra em qualquer THREE.Scene (nesta entrega no palco do pátio; na próxima, no mundo do hangar).
const GRASS = { top: "#8dbb6c", side: "#7a6a52", thickness: 1.4, corner: 10 };

const shellKey = (b) => [b.width, b.depth, b.gates?.start, b.gates?.end, b.docks].join("|");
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

export function createSiteLayer(scene, factory) {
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
  root.add(grass);
  let grassKey = null;
  let bounds = null;

  const shells = new Map(); // id -> { group, key }
  const buildings = new Map(); // id -> prédio da última sincronização
  const labels = createSiteLabels(root);
  const marks = createSiteMarks(root);
  let selectedId = null;
  const roofAlpha = new Map(); // id -> opacidade do telhado (só quando < 1)
  const hiddenIds = new Set();
  let draggingId = null; // casca em arrasto: o sync não mexe na posição dela

  const refreshSelection = () => {
    const b = buildings.get(selectedId);
    const shell = shells.get(selectedId)?.group;
    if (!b || !shell) return marks.select(null);
    marks.select({ width: b.width, depth: b.depth, x: shell.position.x, z: shell.position.z, rotation: THREE.MathUtils.radToDeg(shell.rotation.y) });
  };

  const roofOf = (group) => group.children.find((o) => o.userData.role === "roof") ?? null;
  const applyRoof = (id) => {
    const roof = shells.get(id)?.group && roofOf(shells.get(id).group);
    if (!roof) return;
    const a = roofAlpha.get(id) ?? 1;
    // o voo de entrada chama isto a cada quadro: só recompila o material quando muda a transparência
    if (roof.material.transparent !== a < 1) {
      roof.material.transparent = a < 1;
      roof.material.needsUpdate = true;
    }
    roof.material.opacity = a;
    roof.material.depthWrite = a >= 1;
    roof.visible = a > 0;
  };
  const applyHidden = (id) => {
    const entry = shells.get(id);
    if (entry) entry.group.visible = !hiddenIds.has(id);
    labels.setHidden(id, hiddenIds.has(id));
  };

  const removeShell = (id) => {
    const entry = shells.get(id);
    if (!entry) return;
    root.remove(entry.group);
    entry.group.dispose();
    shells.delete(id);
  };

  const api = {
    root,
    // Recria só as cascas cujo prédio mudou de tamanho, portões ou docas; o selo só redesenha se
    // o nome ou os alertas mudaram; mover ou girar só reposiciona.
    sync(next) {
      const nextBounds = siteBounds(next);
      if (boundsKey(nextBounds) !== grassKey) {
        grassKey = boundsKey(nextBounds);
        grass.geometry.dispose();
        grass.geometry = grassGeometry(nextBounds);
      }
      bounds = nextBounds;
      const seen = new Set();
      for (const b of next.buildings) {
        seen.add(b.id);
        buildings.set(b.id, b);
        const key = shellKey(b);
        let entry = shells.get(b.id);
        if (!entry || entry.key !== key) {
          removeShell(b.id);
          entry = { group: buildShell(b), key };
          shells.set(b.id, entry);
          root.add(entry.group);
          applyRoof(b.id);
        }
        labels.set(b, alertsOf(b));
        applyHidden(b.id);
        if (b.id === draggingId) {
          labels.move(b.id, entry.group.position.x, entry.group.position.z);
          continue;
        }
        entry.group.position.set(b.x ?? 0, 0, b.z ?? 0);
        entry.group.rotation.y = toRad(b.rotation);
      }
      for (const id of [...shells.keys()]) {
        if (seen.has(id)) continue;
        removeShell(id);
        labels.remove(id);
        buildings.delete(id);
        roofAlpha.delete(id);
        hiddenIds.delete(id);
      }
      if (selectedId && !shells.has(selectedId)) selectedId = null;
      if (draggingId && !shells.has(draggingId)) {
        draggingId = null;
        marks.ghost(null);
      }
      labels.setSelected(selectedId);
      refreshSelection();
    },
    // Telhado de um prédio: 1 opaco, entre 0 e 1 translúcido, 0 invisível. Reaplicado se a casca for refeita.
    setRoofOpacity(id, a) {
      const v = Math.min(1, Math.max(0, a));
      if (v >= 1) roofAlpha.delete(id);
      else roofAlpha.set(id, v);
      applyRoof(id);
    },
    // Esconde a casca e o selo de um prédio (ex.: o prédio em que se entrou). Sobrevive ao sync.
    setHidden(id, hidden) {
      if (hidden) hiddenIds.add(id);
      else hiddenIds.delete(id);
      applyHidden(id);
    },
    shellOf: (id) => shells.get(id)?.group ?? null,
    // Arrasto em andamento (id ou null): enquanto durar, sync não reposiciona essa casca.
    setDragging(id) {
      draggingId = id && shells.has(id) ? id : null;
    },
    dragging: () => draggingId,
    shells: () => [...shells.values()].map((e) => e.group),
    buildingOf: (id) => buildings.get(id) ?? null,
    bounds: () => bounds,
    grass,
    labels,
    setSelected(id) {
      selectedId = id && shells.has(id) ? id : null;
      labels.setSelected(selectedId);
      refreshSelection();
    },
    // Põe a casca (e o selo e a marca de seleção) numa pose, sem mexer na fábrica: usado no arrasto.
    place(id, { x, z, rotation }) {
      const shell = shells.get(id)?.group;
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
      [...shells.keys()].forEach(removeShell);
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
