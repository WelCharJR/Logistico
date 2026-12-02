import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { COLORS } from "../core/theme.js";

// Casca dos prédios que não são hangar (refeitório, bombeiros, auditório, serviços, escritório,
// prédio genérico), no estilo da casca do hangar: peças simples fundidas numa malha só, cores por
// vértice. A caixa total é width × height × depth, com a laje de concreto (topo em SLAB) inclusa.
const SLAB = 0.25;
const INSET = 1; // a laje sai 1 m em volta do corpo
const C = {
  slab: COLORS.floorEdge,
  white: "#f4f5f8",
  frame: "#dfe3ea",
  glass: "#7f9ccf",
  dark: "#3a4150",
};

// Caixa de (x0..x1, y0..y1, z0..z1) com cor por vértice, sem índice e sem uv (junta com o resto).
function box(list, color, x0, x1, y0, y1, z0, z1) {
  if (!(x1 > x0 && y1 > y0 && z1 > z0)) return;
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed();
  g.deleteAttribute("uv");
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  paint(g, color);
  list.push(g);
}

function paint(g, color) {
  const c = new THREE.Color(color);
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) c.toArray(arr, i);
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
}

// Prisma de perfil (no plano x-y) extrudado ao longo de z, de z0 a z1.
function prism(list, color, profile, z0, z1) {
  const shape = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  let g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false });
  g.translate(0, 0, z0);
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute("uv");
  paint(g, color);
  list.push(g);
}

// Faixas de janelas numa fachada (frente e fundo, ±z), de y0 a y1.
function windows(list, hx, hz, y0, y1, step = 4) {
  const n = Math.max(1, Math.floor((2 * hx - 2) / step));
  const w = Math.min(step * 0.55, (2 * hx - 2) / n - 0.4);
  for (let i = 0; i < n; i++) {
    const x = -hx + 1 + (i + 0.5) * ((2 * hx - 2) / n);
    for (const s of [-1, 1]) box(list, C.glass, x - w / 2, x + w / 2, y0, y1, s * hz - (s > 0 ? 0 : 0.12), s * hz + (s > 0 ? 0.12 : 0));
  }
}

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
  // Centro de serviços: galpão cinza com telhado em dente de serra e faixa amarela.
  servicos(p, { hx, hz, top }) {
    const wall = top * 0.62;
    box(p, "#9aa3b2", -hx, hx, SLAB, wall, -hz, hz);
    box(p, COLORS.yellow, -hx, hx, wall - 0.9, wall - 0.4, -hz - 0.05, -hz);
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
  // Prédio genérico: caixa bege com platibanda e janelas.
  predio(p, { hx, hz, top }) {
    box(p, "#d9c7a3", -hx, hx, SLAB, top - 0.6, -hz, hz);
    box(p, "#bfa985", -hx, hx, top - 0.6, top, -hz, hz);
    windows(p, hx, hz, SLAB + 1.2, Math.max(SLAB + 2, (top - 0.6) * 0.7), 3.5);
  },
};

// Dente de serra: rampa subindo de z0 (beiral) a z1 (cumeeira), com a face vertical envidraçada.
function sawtooth(list, hx, z0, z1, y0, y1) {
  const g = new THREE.BufferGeometry();
  const P = [
    // rampa
    [-hx, y0, z0], [hx, y0, z0], [hx, y1, z1], [-hx, y0, z0], [hx, y1, z1], [-hx, y1, z1],
    // face vertical (vidro) em z1
    [-hx, y0, z1], [-hx, y1, z1], [hx, y1, z1], [-hx, y0, z1], [hx, y1, z1], [hx, y0, z1],
    // laterais
    [-hx, y0, z0], [-hx, y1, z1], [-hx, y0, z1], [hx, y0, z0], [hx, y0, z1], [hx, y1, z1],
  ];
  g.setAttribute("position", new THREE.Float32BufferAttribute(P.flat(), 3));
  fixWinding(g);
  g.computeVertexNormals();
  const colors = [];
  const roof = new THREE.Color("#7c8696");
  const glass = new THREE.Color(C.glass);
  P.forEach((_, i) => (i >= 6 && i < 12 ? glass : roof).toArray(colors, i * 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  list.push(g);
}

// Vira os triângulos que apontam para dentro (centro da peça) para fora.
function fixWinding(g) {
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3());
  c.y = g.boundingBox.min.y; // peças de telhado: "dentro" é para baixo
  const p = g.attributes.position.array;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < p.length; i += 9) {
    a.fromArray(p, i);
    b.fromArray(p, i + 3);
    d.fromArray(p, i + 6);
    n.subVectors(b, a).cross(d.clone().sub(a));
    m.copy(a).add(b).add(d).divideScalar(3).sub(c);
    if (n.dot(m) < 0) for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
  }
}

// Troca de eixos com determinante negativo inverte a orientação dos triângulos: desfaz.
function flip(g) {
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
  g.computeVertexNormals();
}

export function buildOtherShell(building) {
  const width = building.width;
  const depth = building.depth;
  const height = building.height;
  const hx = width / 2 - INSET;
  const hz = depth / 2 - INSET;
  const parts = [];
  box(parts, C.slab, -width / 2, width / 2, 0, SLAB, -depth / 2, depth / 2);
  (TYPES[building.type] ?? TYPES.predio)(parts, { hx, hz, top: height });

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
