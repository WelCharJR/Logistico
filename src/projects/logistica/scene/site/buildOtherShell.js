import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { C, SLAB, box, facadeBand, prism, sawtooth, windows, flip } from "./shellParts.js";
import { PLANT_SHELLS } from "./plantShellTypes.js";
import { COLORS } from "../core/theme.js";
import { hasFacadeBand } from "../../domain/factory/buildingTypes.js";

// Casca dos prédios que não são hangar (refeitório, bombeiros, auditório, serviços, escritório,
// prédio genérico e os tipos da planta em plantShellTypes.js), no estilo da casca do hangar: peças
// simples fundidas numa malha só, cores por vértice. A caixa total é width × height × depth, com a
// laje de concreto (topo em SLAB) inclusa.
const INSET = 1; // a laje sai 1 m em volta do corpo

const TYPES = {
  // Refeitório: corpo baixo creme, telhado terracota, marquise na frente e janelas largas.
  refeitorio(p, { hx, hz, top }) {
    const wall = top * 0.78;
    box(p, "#f1e3c8", -hx + 1, hx - 1, SLAB, wall, -hz + 3, hz - 1);
    box(p, "#c8643b", -hx + 0.5, hx - 0.5, wall, top, -hz + 2.5, hz - 0.5);
    box(p, "#c8643b", -hx + 2, hx - 2, wall * 0.62, wall * 0.62 + 0.3, -hz, -hz + 3); // marquise
    for (const s of [-1, 1]) box(p, C.frame, s * (hx - 2.4), s * (hx - 2.4) + 0.4, SLAB, wall * 0.62, -hz + 0.2, -hz + 0.6);
    windows(p, hx - 1, hz - 1, SLAB + 1, wall * 0.55, 5);
  },
  // Bombeiros: corpo vermelho, portões brancos na frente e uma torre de treino num canto.
  bombeiros(p, { hx, hz, top }) {
    const body = top * 0.72;
    const tower = Math.min(hx * 0.35, 6);
    box(p, "#d23b33", -hx, hx - tower, SLAB, body, -hz, hz);
    box(p, "#a92a24", -hx, hx - tower, body, body + 0.4, -hz, hz);
    box(p, "#b8322b", hx - tower, hx, SLAB, top, -hz + hz * 0.5, hz);
    box(p, C.white, hx - tower, hx, top - 0.5, top, -hz + hz * 0.5, hz);
    const doors = Math.max(1, Math.min(4, Math.floor((2 * hx - tower) / 6)));
    const span = (2 * hx - tower - 2) / doors;
    for (let i = 0; i < doors; i++) {
      const x = -hx + 1 + (i + 0.5) * span;
      box(p, C.white, x - span * 0.38, x + span * 0.38, SLAB, body * 0.75, -hz - 0.01, -hz + 0.15);
    }
  },
  // Auditório: volume em cunha (sobe para o fundo), roxo, com saguão envidraçado na frente.
  auditorio(p, { hx, hz, top }) {
    const lobby = Math.min(hz * 0.35, 6);
    box(p, C.glass, -hx + 2, hx - 2, SLAB, top * 0.4, -hz, -hz + lobby);
    box(p, C.white, -hx + 1.5, hx - 1.5, top * 0.4, top * 0.4 + 0.4, -hz, -hz + lobby);
    // perfil em z-y (fundo alto), girado para o comprimento ficar em x
    const d0 = -hz + lobby;
    const profile = [[d0, SLAB], [hz, SLAB], [hz, top], [d0, top * 0.45]];
    const tmp = [];
    prism(tmp, "#6e4fb8", profile, -hx, hx);
    // extrudado em z: trocar eixos (x do perfil vira z do mundo, extrusão vira x)
    tmp.forEach((g) => {
      g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
      flip(g);
      p.push(g);
    });
  },
  // Centro de serviços: galpão com telhado em dente de serra; cinza com faixa amarela, ou claro com
  // a faixa azul quando `band`.
  servicos(p, { hx, hz, top, band }) {
    const wall = top * 0.62;
    box(p, band ? C.white : "#9aa3b2", -hx, hx, SLAB, wall, -hz, hz);
    if (band) facadeBand(p, hx, hz, wall);
    else box(p, COLORS.yellow, -hx, hx, wall - 0.9, wall - 0.4, -hz - 0.05, -hz);
    const teeth = Math.max(1, Math.round((2 * hz) / 8));
    const t = (2 * hz) / teeth;
    for (let i = 0; i < teeth; i++) {
      const z0 = -hz + i * t;
      sawtooth(p, hx, z0, z0 + t, wall, top);
    }
  },
  // Escritório: torre de andares com faixas de vidro azul e lajes brancas.
  escritorio(p, { hx, hz, top }) {
    const floors = Math.max(1, Math.round((top - SLAB) / 3.5));
    const h = (top - SLAB - 0.4) / floors;
    for (let i = 0; i < floors; i++) {
      const y = SLAB + i * h;
      box(p, C.white, -hx, hx, y, y + h * 0.3, -hz, hz);
      box(p, "#5f86d6", -hx + 0.25, hx - 0.25, y + h * 0.3, y + h, -hz + 0.25, hz - 0.25);
    }
    box(p, C.white, -hx, hx, top - 0.4, top, -hz, hz);
  },
  // Prédio genérico: caixa bege com platibanda e janelas; branca com a faixa azul quando `band`.
  predio(p, { hx, hz, top, band }) {
    box(p, band ? C.white : "#d9c7a3", -hx, hx, SLAB, top - 0.6, -hz, hz);
    box(p, band ? C.white : "#bfa985", -hx, hx, top - 0.6, top, -hz, hz);
    if (band) facadeBand(p, hx, hz, top);
    windows(p, hx, hz, SLAB + 1.2, Math.max(SLAB + 2, (top - 0.6) * 0.7), 3.5);
  },
};

export function buildOtherShell(building) {
  const width = building.width;
  const depth = building.depth;
  const height = building.height;
  const hx = width / 2 - INSET;
  const hz = depth / 2 - INSET;
  const parts = [];
  box(parts, C.slab, -width / 2, width / 2, 0, SLAB, -depth / 2, depth / 2);
  (TYPES[building.type] ?? PLANT_SHELLS[building.type] ?? TYPES.predio)(parts, { hx, hz, top: height, band: hasFacadeBand(building) });

  const list = parts.filter((g) => g.attributes.position.count > 0);
  for (const g of list) if (!g.attributes.normal) g.computeVertexNormals();
  // as peças acima põem a fachada (portões, saguão, marquise) em −z; meia volta a leva para +z,
  // o lado que a câmera de abertura do pátio vê
  const geometry = mergeGeometries(list).rotateY(Math.PI);
  list.forEach((g) => g.dispose());
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const group = new THREE.Group();
  group.add(mesh);
  group.position.set(building.x ?? 0, 0, building.z ?? 0);
  group.rotation.y = ((building.rotation ?? 0) * Math.PI) / 180;
  group.userData = { buildingId: building.id };
  group.dispose = () => {
    geometry.dispose();
    material.dispose();
  };
  return group;
}
