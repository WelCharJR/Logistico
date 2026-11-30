import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Nível de detalhe das estantes. De perto: as 120 caixas de verdade (hover, abrir, peças dentro).
// De longe: uma versão "fundida" (poucas peças 3D, caixas já pintadas), sem as peças de dentro.
// A troca usa uma faixa (histerese) para não piscar na fronteira.
export const LOD = { nearIn: 26, nearOut: 32, contentsIn: 16, contentsOut: 20 };

// Limites pela quantidade de kanbans: com poucos não simplifica nada (como era antes da
// otimização); quanto mais kanbans, mais perto a câmera precisa estar para o detalhe aparecer.
const TIERS = [
  [12, { nearIn: Infinity, nearOut: Infinity, contentsIn: Infinity, contentsOut: Infinity }],
  [30, { nearIn: 60, nearOut: 70, contentsIn: 45, contentsOut: 52 }],
  [60, { nearIn: 42, nearOut: 50, contentsIn: 28, contentsOut: 34 }],
  [Infinity, LOD],
];
export const lodFor = (count) => TIERS.find(([max]) => count <= max)[1];

export function lodState(prev, distance, limits = LOD) {
  const near = prev?.near ? distance < limits.nearOut : distance < limits.nearIn;
  const contents = near && (prev?.contents ? distance < limits.contentsOut : distance < limits.contentsIn);
  return { near, contents };
}

// Junta malhas por material (sem descartar as geometrias de origem, que são compartilhadas).
// items: [{ geometry, material, matrix }]. Devolve um Group com uma malha por material.
export function mergeByMaterial(items, { castShadow = true } = {}) {
  const buckets = new Map();
  for (const { geometry, material, matrix } of items) {
    let geo = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(geo.attributes)) if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.applyMatrix4(matrix);
    if (!buckets.has(material)) buckets.set(material, []);
    buckets.get(material).push(geo);
  }
  const group = new THREE.Group();
  buckets.forEach((geos, material) => {
    const mesh = new THREE.Mesh(mergeGeometries(geos), material);
    geos.forEach((g) => g.dispose());
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  });
  return group;
}

// Malhas filhas de um grupo, na posição relativa ao grupo.
export function meshesOf(root) {
  root.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const out = [];
  root.traverse((o) => {
    if (o.isMesh) out.push({ geometry: o.geometry, material: o.userData.baseMat || o.material, matrix: new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld), mesh: o });
  });
  return out;
}

const simpleTag = new THREE.BoxGeometry(0.28, 0.12, 0.025);
const simpleLip = new THREE.BoxGeometry(0.46, 0.07, 0.08);
simpleTag.userData.shared = simpleLip.userData.shared = true;

// Versão de longe das caixas: caixa + porta-etiqueta + etiqueta (simples) de cada posição.
export function buildFarBins(rack) {
  const bins = rack.userData.bins;
  rack.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(rack.matrixWorld).invert();
  const items = [];
  bins.children.forEach((bin) => {
    const { crate, tag, lip } = bin.userData;
    for (const [mesh, geometry] of [[crate, crate?.geometry], [lip, simpleLip], [tag, simpleTag]]) {
      if (!mesh) continue;
      mesh.updateWorldMatrix(true, false);
      // posição de "casa" da caixa (sem o puxão do hover)
      const local = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
      if (bin.userData.home) local.premultiply(new THREE.Matrix4().makeTranslation(bin.userData.home.x - bin.position.x, bin.userData.home.y - bin.position.y, bin.userData.home.z - bin.position.z));
      items.push({ geometry, material: mesh.userData.baseMat || mesh.material, matrix: local });
    }
  });
  return mergeByMaterial(items, { castShadow: false }); // de longe a sombra da estrutura basta
}

// Troca perto/longe numa estante já montada (buildKanban marca bins/far/userData).
export function applyLod(rack, state) {
  const prev = rack.userData.lod;
  rack.userData.lod = state;
  if (!prev || prev.near !== state.near) {
    const bins = rack.userData.bins;
    bins.visible = state.near;
    if (state.near) {
      setAuto(bins, true);
      bins.updateMatrixWorld(true); // a estante pode ter mudado de lugar enquanto estava longe
    } else {
      bins.updateMatrixWorld(true); // posições certas uma última vez (a versão fundida e o brilho usam)
      if (rack.userData.farDirty) refreshFar(rack);
      // longe: as 120 caixas (e o que tem dentro) não recalculam posição a cada quadro
      setAuto(bins, false);
    }
    rack.userData.far.visible = !state.near;
  }
  if (!prev || prev.contents !== state.contents) {
    rack.userData.bins.children.forEach((bin) => {
      const c = bin.userData.contents;
      if (!c) return;
      bin.userData.contentsOn = state.contents;
      c.visible = state.contents && !!c.userData.full;
    });
  }
}

function setAuto(root, on) {
  root.traverse((o) => {
    o.matrixAutoUpdate = on;
    o.matrixWorldAutoUpdate = on;
  });
}

export function refreshFar(rack) {
  const far = rack.userData.far;
  far.children.forEach((m) => m.geometry.dispose());
  far.clear();
  buildFarBins(rack).children.slice().forEach((m) => far.add(m));
  rack.userData.farDirty = false;
  rack.userData.fadeDirty = true; // estante esmaecida: reaplica a transparência nas malhas novas
}
