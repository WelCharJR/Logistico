import * as THREE from "three";
import { COLORS } from "../core/theme.js";
import { SURFACE_LAYERS } from "../../domain/factory/surfaces.js";

// Terreno do pátio numa geometria só (sem índice): cada peça vira triângulos com a cor por vértice.
// O material do terreno não grava profundidade, então quem fica por cima é quem vem depois na lista:
// pavimento e estacionamento, pistas, taxiway e ponto de ônibus, ruas (SURFACE_LAYERS), cada camada seguida das próprias marcações
// (assim uma rua que cruza a pista cobre a faixa central dela).
export const TERRAIN_Y = { pavement: 0, parking: 0, runway: 0.01, taxiway: 0.01, dirt_runway: 0.01, bus_stop: 0.01, road: 0.02, mark: 0.005 };

const COLOR = {
  pavement: "#c3c7ce",
  parking: "#5d636d",
  runway: "#41464f",
  taxiway: "#565c66",
  dirt_runway: "#b5774a",
  bus_stop: "#d3d6dc",
  road: "#4b5059",
  white: "#f2f4f7",
  yellow: COLORS.yellow,
};
const SELECT = new THREE.Color(COLORS.blue);
const SELECT_MIX = 0.45;
const DISC_SIDES = 12;

// Acumula triângulos virados para cima (normal +y), corrigindo a ordem dos vértices se preciso.
function sink() {
  const pos = [];
  const col = [];
  const tri = (a, b, c, y, color) => {
    const cross = (c[1] - a[1]) * (b[0] - a[0]) - (b[1] - a[1]) * (c[0] - a[0]);
    const [p, q] = cross > 0 ? [c, b] : [b, c]; // de cima, anti-horário em x-z = normal +y
    pos.push(a[0], y, a[1], p[0], y, p[1], q[0], y, q[1]);
    for (let i = 0; i < 3; i++) col.push(color.r, color.g, color.b);
  };
  const quad = (a, b, c, d, y, color) => {
    tri(a, b, c, y, color);
    tri(a, c, d, y, color);
  };
  return { pos, col, tri, quad };
}

const tint = (hex, selected) => {
  const c = new THREE.Color(hex);
  return selected ? c.lerp(SELECT, SELECT_MIX) : c;
};

// Ponto local (lx ao longo da largura, lz ao longo da profundidade) → mundo; convenção de footprint.
const placer = (s) => {
  const r = ((s.rotation || 0) * Math.PI) / 180;
  const c = Math.cos(r);
  const n = Math.sin(r);
  return (lx, lz) => [s.x + lx * c + lz * n, s.z - lx * n + lz * c];
};

// Retângulo local de (x0, z0) a (x1, z1) na peça.
const rectIn = (out, at, x0, z0, x1, z1, y, color) => out.quad(at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1), y, color);

function rectBase(out, s, selected) {
  const at = placer(s);
  rectIn(out, at, -s.width / 2, -s.depth / 2, s.width / 2, s.depth / 2, TERRAIN_Y[s.kind], tint(COLOR[s.kind], selected));
}

// Tracejado ao longo do x local, de a até b, centrado em z = zc.
function dashes(out, at, a, b, zc, w, on, off, y, color) {
  for (let x = a; x + on <= b + 1e-9; x += on + off) rectIn(out, at, x, zc - w / 2, x + on, zc + w / 2, y, color);
}

// Ponto de ônibus: faixa amarela ao longo do x local a 3,5 m da borda +z e, entre ela e a borda,
// linhas transversais a cada 15 m (as vagas dos ônibus).
function busStopMarks(out, s, y, selected) {
  const at = placer(s);
  const yellow = tint(COLOR.yellow, selected);
  const w = 0.2;
  const L = s.width / 2;
  const edge = s.depth / 2;
  const z0 = edge - 3.5;
  rectIn(out, at, -L, z0 - w / 2, L, z0 + w / 2, y, yellow);
  for (let x = -L; x <= L - w + 1e-9; x += 15) rectIn(out, at, x, z0 + w / 2, x + w, edge, y, yellow);
}

function rectMarks(out, s, selected) {
  const y = TERRAIN_Y[s.kind] + TERRAIN_Y.mark;
  if (s.kind === "bus_stop") return busStopMarks(out, s, y, selected);
  // eixo longo da peça vira o x local de trabalho
  const long = s.width >= s.depth;
  const L = long ? s.width : s.depth;
  const W = long ? s.depth : s.width;
  const base = placer(s);
  const at = long ? base : (lx, lz) => base(-lz, lx);
  const white = tint(COLOR.white, selected);
  if (s.kind === "runway") {
    const bar = { len: Math.min(30, L * 0.04), gap: 6 };
    const margin = L >= 200 ? bar.gap + bar.len + 20 : 2;
    if (L >= 200 && W >= 10) {
      // barras de cabeceira nas duas pontas
      const n = Math.max(2, Math.floor((W - 6) / 3.6 / 2) * 2);
      const bw = 1.8;
      const step = (W - 6) / n;
      for (const end of [-1, 1]) {
        const x0 = end < 0 ? -L / 2 + bar.gap : L / 2 - bar.gap - bar.len;
        for (let i = 0; i < n; i++) {
          const zc = -W / 2 + 3 + (i + 0.5) * step;
          rectIn(out, at, x0, zc - bw / 2, x0 + bar.len, zc + bw / 2, y, white);
        }
      }
    }
    const w = Math.max(0.3, Math.min(0.9, W * 0.02));
    const on = Math.min(30, L * 0.08);
    dashes(out, at, -L / 2 + margin, L / 2 - margin, 0, w, on, on * 0.67, y, white);
  } else if (s.kind === "taxiway") {
    const w = Math.min(0.3, W * 0.1);
    rectIn(out, at, -L / 2, -w / 2, L / 2, w / 2, y, tint(COLOR.yellow, selected));
  } else if (s.kind === "parking") {
    // vagas de 5 m nas duas bordas (ou uma fileira, se estreito), linhas a cada 2,5 m
    const stall = 5;
    const rows = W >= 2 * stall + 4 ? [-W / 2, W / 2 - stall] : W >= stall ? [-W / 2] : [];
    const lw = 0.12;
    for (const z0 of rows)
      for (let x = -L / 2 + 0.5; x <= L / 2 - 0.5 + 1e-9; x += 2.5) rectIn(out, at, x - lw / 2, z0 + 0.3, x + lw / 2, z0 + stall - 0.3, y, white);
  }
}

const roadPath = (s) => (s.closed ? [...s.points, s.points[0]] : s.points);

function roadBase(out, s, selected) {
  const color = tint(COLOR.road, selected);
  const y = TERRAIN_Y.road;
  const h = s.width / 2;
  const pts = roadPath(s);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len === 0) continue;
    const nx = (-(bz - az) / len) * h;
    const nz = ((bx - ax) / len) * h;
    out.quad([ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz], y, color);
  }
  // disco em cada ponto: juntas e pontas redondas
  for (const [x, z] of s.points)
    for (let k = 0; k < DISC_SIDES; k++) {
      const a0 = (k / DISC_SIDES) * Math.PI * 2;
      const a1 = ((k + 1) / DISC_SIDES) * Math.PI * 2;
      out.tri([x, z], [x + Math.cos(a0) * h, z + Math.sin(a0) * h], [x + Math.cos(a1) * h, z + Math.sin(a1) * h], y, color);
    }
}

function roadMarks(out, s, selected) {
  const white = tint(COLOR.white, selected);
  const y = TERRAIN_Y.road + TERRAIN_Y.mark;
  const pts = roadPath(s);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len === 0) continue;
    const ang = Math.atan2(-(bz - az), bx - ax); // rotação tal que o x local aponta de a para b
    const at = placer({ x: (ax + bx) / 2, z: (az + bz) / 2, rotation: (ang * 180) / Math.PI });
    // tracejado 3 m / 3 m, centrado no segmento
    const n = Math.floor((len + 3) / 6);
    const start = -(n * 6 - 3) / 2;
    dashes(out, at, start, len / 2, 0, 0.25, 3, 3, y, white);
  }
}

export function buildTerrainGeometry(surfaces, { selectedId } = {}) {
  const out = sink();
  const list = Array.isArray(surfaces) ? surfaces : [];
  for (const kinds of SURFACE_LAYERS) {
    const layer = list.filter((s) => kinds.includes(s.kind));
    const isRoad = kinds[0] === "road";
    for (const s of layer) (isRoad ? roadBase : rectBase)(out, s, s.id === selectedId);
    for (const s of layer) (isRoad ? roadMarks : rectMarks)(out, s, s.id === selectedId);
  }
  const g = new THREE.BufferGeometry();
  const count = out.pos.length / 3;
  const normals = new Float32Array(count * 3);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute("position", new THREE.Float32BufferAttribute(out.pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(out.col, 3));
  return g;
}
