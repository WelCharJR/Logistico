import * as THREE from "three";
import { COLORS } from "../core/theme.js";

// Rascunho da ferramenta de rua no chão: faixa azul translúcida com a largura da rua (pontos já
// postos e o trecho até o mouse, juntas redondas), com um disco branco em cada ponto. Uma malha só, escondida
// quando não há rascunho (nenhuma chamada de desenho parada). Não pega clique.
const STRIP_Y = 0.06;
const DOT_Y = 0.08;
const SIDES = 16;
const BLUE = new THREE.Color(COLORS.blue);
const WHITE = new THREE.Color("#ffffff");

// Faixa sem sobreposição (a transparência não escurece as juntas): cada trecho é um trapézio que
// termina no ponto de esquadro do lado de dentro da curva, e o lado de fora ganha um leque redondo.
// Curva muito fechada (quase volta) cai no disco inteiro, com sobreposição pequena.
function strip(path, closed, h, tri, color) {
  const n = path.length;
  const segs = closed ? n : n - 1;
  const dir = [];
  for (let i = 0; i < segs; i++) {
    const [ax, az] = path[i];
    const [bx, bz] = path[(i + 1) % n];
    const len = Math.hypot(bx - ax, bz - az);
    dir.push({ dx: (bx - ax) / len, dz: (bz - az) / len, nx: -(bz - az) / len, nz: (bx - ax) / len });
  }
  const off = ([x, z], d, k) => [x + d.nx * h * k, z + d.nz * h * k];
  const fan = (p, from, sweep) => {
    const a0 = Math.atan2(from[1] - p[1], from[0] - p[0]);
    const steps = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 10)));
    for (let k = 0; k < steps; k++) {
      const t0 = a0 + (sweep * k) / steps;
      const t1 = a0 + (sweep * (k + 1)) / steps;
      tri(p, [p[0] + Math.cos(t0) * h, p[1] + Math.sin(t0) * h], [p[0] + Math.cos(t1) * h, p[1] + Math.sin(t1) * h], STRIP_Y, color);
    }
  };
  const start = [];
  const end = [];
  for (let j = 0; j < n; j++) {
    const p = path[j];
    const a = j > 0 ? j - 1 : closed ? segs - 1 : -1; // trecho que chega em j
    const b = j < segs ? j : -1; // trecho que sai de j
    if (a < 0 || b < 0) {
      const d = dir[a < 0 ? b : a];
      const k = a < 0 ? 1 : -1; // começo: de +n por trás até −n; fim: de −n pela frente até +n
      if (a < 0) start[b] = { 1: off(p, d, 1), [-1]: off(p, d, -1) };
      else end[a] = { 1: off(p, d, 1), [-1]: off(p, d, -1) };
      fan(p, off(p, d, k), Math.PI);
      continue;
    }
    const da = dir[a];
    const db = dir[b];
    const cross = da.dx * db.dz - da.dz * db.dx;
    const dot = da.nx * db.nx + da.nz * db.nz;
    if (Math.abs(cross) < 1e-9 && dot > 0) {
      end[a] = start[b] = { 1: off(p, da, 1), [-1]: off(p, da, -1) };
      continue;
    }
    end[a] = { 1: off(p, da, 1), [-1]: off(p, da, -1) };
    start[b] = { 1: off(p, db, 1), [-1]: off(p, db, -1) };
    if (1 + dot < 0.15) {
      fan(p, off(p, da, 1), Math.PI * 2); // quase volta: disco inteiro
      continue;
    }
    const inner = cross > 0 ? 1 : -1; // virando para o lado +n, o de dentro é o +n
    const m = (h * inner) / (1 + dot);
    const x = [p[0] + (da.nx + db.nx) * m, p[1] + (da.nz + db.nz) * m];
    end[a][inner] = x;
    start[b][inner] = x;
    const oa = end[a][-inner];
    const ob = start[b][-inner];
    let sweep = Math.atan2(ob[1] - p[1], ob[0] - p[0]) - Math.atan2(oa[1] - p[1], oa[0] - p[0]);
    sweep = Math.atan2(Math.sin(sweep), Math.cos(sweep));
    tri(p, x, oa, STRIP_Y, color);
    tri(p, ob, x, STRIP_Y, color);
    fan(p, oa, sweep);
  }
  for (let i = 0; i < segs; i++) {
    tri(start[i][1], end[i][1], end[i][-1], STRIP_Y, color);
    tri(start[i][1], end[i][-1], start[i][-1], STRIP_Y, color);
  }
}

function draftGeometry({ points, hover, width, closed }) {
  const pos = [];
  const col = [];
  // triângulo virado para cima (normal +y), qualquer que seja a ordem recebida
  const tri = (a, b, c, y, color) => {
    const cross = (c[1] - a[1]) * (b[0] - a[0]) - (b[1] - a[1]) * (c[0] - a[0]);
    const [p, q] = cross > 0 ? [c, b] : [b, c];
    pos.push(a[0], y, a[1], p[0], y, p[1], q[0], y, q[1]);
    for (let i = 0; i < 3; i++) col.push(color.r, color.g, color.b);
  };
  const disc = ([x, z], r, y, color) => {
    for (let k = 0; k < SIDES; k++) {
      const a0 = (k / SIDES) * Math.PI * 2;
      const a1 = ((k + 1) / SIDES) * Math.PI * 2;
      tri([x, z], [x + Math.cos(a0) * r, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, z + Math.sin(a1) * r], y, color);
    }
  };
  // caminho sem pontos repetidos em seguida (o mouse em cima do último ponto, o anel no primeiro)
  const path = [];
  for (const p of hover ? [...points, hover] : points) {
    const last = path[path.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) path.push(p);
  }
  const ring = closed && path.length >= 3;
  if (ring && path[0][0] === path[path.length - 1][0] && path[0][1] === path[path.length - 1][1]) path.pop();
  if (path.length >= 2) strip(path, ring && path.length >= 3, width / 2, tri, BLUE);
  const dot = Math.min(1.4, Math.max(0.8, width / 6));
  for (const p of points) disc(p, dot, DOT_Y, WHITE);
  if (hover) disc(hover, dot * 0.7, DOT_Y, BLUE);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function createRoadDraftMarks(parent) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mesh.name = "road-draft";
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.visible = false;
  parent.add(mesh);
  return {
    mesh,
    // { points: [[x, z]], hover: [x, z] | null, width, closed } ou null (esconde).
    set(draft) {
      mesh.geometry.dispose();
      const empty = !draft || (!draft.points.length && !draft.hover);
      mesh.geometry = empty ? new THREE.BufferGeometry() : draftGeometry(draft);
      mesh.visible = !empty;
    },
    dispose() {
      parent.remove(mesh);
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
