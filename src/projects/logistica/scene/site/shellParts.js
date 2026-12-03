import * as THREE from "three";
import { COLORS } from "../core/theme.js";

// Peças simples das cascas dos prédios (buildOtherShell.js e plantShellTypes.js): caixas, prismas,
// janelas e dentes de serra, cada uma uma geometria sem índice e sem uv, com cor por vértice, para
// serem fundidas numa malha só.
export const SLAB = 0.25;
export const C = {
  slab: COLORS.floorEdge,
  white: "#f4f5f8",
  frame: "#dfe3ea",
  glass: "#7f9ccf",
  dark: "#3a4150",
};

// Caixa de (x0..x1, y0..y1, z0..z1) com cor por vértice, sem índice e sem uv (junta com o resto).
export function box(list, color, x0, x1, y0, y1, z0, z1) {
  if (!(x1 > x0 && y1 > y0 && z1 > z0)) return;
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed();
  g.deleteAttribute("uv");
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  paint(g, color);
  list.push(g);
}

export function paint(g, color) {
  const c = new THREE.Color(color);
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) c.toArray(arr, i);
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
}

// Prisma de perfil (no plano x-y) extrudado ao longo de z, de z0 a z1.
export function prism(list, color, profile, z0, z1) {
  const shape = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  let g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false });
  g.translate(0, 0, z0);
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute("uv");
  paint(g, color);
  list.push(g);
}

// Faixas de janelas numa fachada (frente e fundo, ±z), de y0 a y1.
export function windows(list, hx, hz, y0, y1, step = 4) {
  const n = Math.max(1, Math.floor((2 * hx - 2) / step));
  const w = Math.min(step * 0.55, (2 * hx - 2) / n - 0.4);
  for (let i = 0; i < n; i++) {
    const x = -hx + 1 + (i + 0.5) * ((2 * hx - 2) / n);
    for (const s of [-1, 1]) box(list, C.glass, x - w / 2, x + w / 2, y0, y1, s * hz - (s > 0 ? 0 : 0.12), s * hz + (s > 0 ? 0.12 : 0));
  }
}

// Dente de serra: rampa subindo de z0 (beiral) a z1 (cumeeira), com a face vertical envidraçada.
export function sawtooth(list, hx, z0, z1, y0, y1) {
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
export function fixWinding(g) {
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
export function flip(g) {
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
  g.computeVertexNormals();
}
