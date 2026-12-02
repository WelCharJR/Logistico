import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { COLORS, addBox } from "../core/theme.js";
import { buildHall } from "../hangar/buildHall.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";
import { layoutOf } from "../../domain/factory/factory.js";

const WALL_HEIGHT = 8.5;
const SLAB_MARGIN = 1.2;

// Casca do hangar para a vista do pátio: paredes, portões, docas, porta de pessoal, letreiro, telhado e laje,
// fundidos por material. As cores vão em atributo de vértice, então todo o opaco vira um único mesh;
// o vidro (transparente) e as placas com texto (textura própria) ficam à parte.
export function buildShell(building) {
  const layout = layoutOf(building);
  const bounds = hallBounds(layout.hall, { gates: layout.gates, docks: layout.docks });
  const { width, depth } = bounds;

  const structure = new THREE.Group();
  buildHall(new THREE.Group(), structure, bounds, { shell: true });

  // Telhado: laje fina cinza-claro com faixa azul na borda; e a laje de concreto do piso.
  const extras = new THREE.Group();
  const grey = new THREE.MeshStandardMaterial({ color: "#dfe3ea", roughness: 0.75 });
  const blue = new THREE.MeshStandardMaterial({ color: COLORS.blue, roughness: 0.45, metalness: 0.15 });
  const concrete = new THREE.MeshStandardMaterial({ color: COLORS.floorEdge, roughness: 0.9 });
  const y = WALL_HEIGHT + 0.4;
  addBox(extras, width + 0.8, 0.3, depth + 0.8, 0, y, 0, grey, { radius: 0.05 });
  addBox(extras, width + 1, 0.34, 0.3, 0, y, -(depth + 0.8) / 2, blue, { radius: 0.05 });
  addBox(extras, width + 1, 0.34, 0.3, 0, y, (depth + 0.8) / 2, blue, { radius: 0.05 });
  addBox(extras, 0.3, 0.34, depth + 0.8, -(width + 0.8) / 2, y, 0, blue, { radius: 0.05 });
  addBox(extras, 0.3, 0.34, depth + 0.8, (width + 0.8) / 2, y, 0, blue, { radius: 0.05 });
  addBox(extras, width + 2 * SLAB_MARGIN, 0.22, depth + 2 * SLAB_MARGIN, 0, -0.11, 0, concrete, { radius: 0.08 });

  structure.updateMatrixWorld(true);
  extras.updateMatrixWorld(true);

  const opaque = [];
  const roof = [];
  const glass = [];
  const textMeshes = [];
  const owned = new Set([grey, blue, concrete]);
  const color = new THREE.Color();
  const collect = (root) =>
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      // caixas arredondadas viram caixas simples (vista de longe): 12 triângulos em vez de centenas
      let src = o.geometry;
      if (!m.map && src.type === "RoundedBoxGeometry") {
        src.computeBoundingBox();
        const size = src.boundingBox.getSize(new THREE.Vector3());
        const centre = src.boundingBox.getCenter(new THREE.Vector3());
        src = new THREE.BoxGeometry(size.x, size.y, size.z).translate(centre.x, centre.y, centre.z);
      }
      const world = (src === o.geometry ? src.clone() : src).applyMatrix4(o.matrixWorld);
      if (m.map) {
        const mesh = new THREE.Mesh(world, m);
        owned.add(m);
        textMeshes.push(mesh);
        return;
      }
      const g = world.index ? world : world.toNonIndexed();
      for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
      color.set(m.color);
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) color.toArray(arr, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
      (m === grey || m === blue ? roof : m.transparent ? glass : opaque).push(g);
    });
  collect(structure);
  collect(extras);

  const group = new THREE.Group();
  const geometries = [];
  const add = (list, material, role) => {
    if (!list.length) return;
    const g = mergeGeometries(list);
    list.forEach((x) => x.dispose());
    geometries.push(g);
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (role) mesh.userData.role = role;
    group.add(mesh);
  };
  const opaqueMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  const glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.75 });
  // telhado à parte, com material próprio, para poder esmaecer sem afetar o resto da casca
  const roofMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  add(opaque, opaqueMat);
  add(roof, roofMat, "roof");
  add(glass, glassMat);
  textMeshes.forEach((mesh) => group.add(mesh));

  // libera os materiais temporários do andaime (as geometrias ficam na lista de descarte do grupo)
  [grey, blue, concrete].forEach((m) => m.dispose());

  group.position.set(building.x ?? 0, 0, building.z ?? 0);
  group.rotation.y = ((building.rotation ?? 0) * Math.PI) / 180;
  group.userData = { buildingId: building.id };
  group.dispose = () => {
    geometries.forEach((g) => g.dispose());
    textMeshes.forEach((mesh) => mesh.geometry.dispose());
    [opaqueMat, roofMat, glassMat, ...[...owned].filter((m) => m.map)].forEach((m) => {
      m.map?.dispose();
      m.dispose();
    });
  };
  return group;
}
