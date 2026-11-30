// Arrastar kanban: guias de alinhamento (encaixa no centro de outro kanban quando chega perto) e
// aviso de colisão (em cima de outro kanban, de uma estação ou de um caminho). Sem Three.js.
import { hasModel, stationObstacle } from "./stationLayout.js";

export const PLACE = { rackHalfX: 2.8, rackHalfZ: 0.85, snap: 0.35, gap: 0.1 };

// Cantos do retângulo (graus no mesmo sentido do rotation.y das estantes).
export function corners({ x, z, rotation = 0, halfX = PLACE.rackHalfX, halfZ = PLACE.rackHalfZ }) {
  const r = (rotation * Math.PI) / 180,
    cos = Math.cos(r),
    sin = Math.sin(r);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const lx = a * halfX,
      lz = b * halfZ;
    return { x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos };
  });
}

// Retângulos orientados se sobrepõem? (eixos separadores)
export function rectsOverlap(a, b) {
  const pa = corners(a),
    pb = corners(b);
  for (const poly of [pa, pb])
    for (let i = 0; i < 4; i++) {
      const p = poly[i],
        q = poly[(i + 1) % 4];
      const nx = q.z - p.z,
        nz = p.x - q.x;
      const proj = (pts) => pts.map((c) => c.x * nx + c.z * nz);
      const A = proj(pa),
        B = proj(pb);
      if (Math.max(...A) <= Math.min(...B) || Math.max(...B) <= Math.min(...A)) return false;
    }
  return true;
}

const segDist = (p, a, b) => {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    len = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
};
const cross = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
const segsCross = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
const inside = (p, poly) => {
  let s = 0;
  for (let i = 0; i < poly.length; i++) s += Math.sign(cross(poly[i], poly[(i + 1) % poly.length], p));
  return Math.abs(s) === poly.length;
};

// Distância entre um trecho de caminho e o retângulo (0 se cruzam).
export function segmentRectDistance(a, b, rect) {
  const poly = corners(rect);
  if (inside(a, poly) || inside(b, poly)) return 0;
  let d = Infinity;
  for (let i = 0; i < 4; i++) {
    const p = poly[i],
      q = poly[(i + 1) % 4];
    if (segsCross(a, b, p, q)) return 0;
    d = Math.min(d, segDist(p, a, b), segDist(a, p, q), segDist(b, p, q));
  }
  return d;
}

// O que o kanban (na posição candidata) atrapalha? { kind, id } ou null.
export function collisionAt(kanban, layout) {
  const rack = { x: kanban.x, z: kanban.z, rotation: kanban.rotation || 0, halfX: PLACE.rackHalfX - PLACE.gap, halfZ: PLACE.rackHalfZ - PLACE.gap };
  for (const other of layout.kanbans || []) {
    if (other.id === kanban.id) continue;
    if (rectsOverlap(rack, { x: other.x, z: other.z, rotation: other.rotation || 0 })) return { kind: "kanban", id: other.id };
  }
  for (const area of layout.areas || []) {
    if (!hasModel(area.type)) continue; // área comum pode guardar kanbans
    const ob = stationObstacle(area);
    if (ob && rectsOverlap(rack, ob)) return { kind: "area", id: area.id };
  }
  for (const path of layout.paths || []) {
    const pts = path.points || [],
      half = (path.width || 2.4) / 2;
    for (let i = 0; i + 1 < pts.length; i++) if (segmentRectDistance(pts[i], pts[i + 1], rack) < half) return { kind: "path", id: path.id };
  }
  return null;
}

// Encaixe no alinhamento de outros kanbans (centros em x e em z). Devolve a posição ajustada e as
// guias a desenhar: { x, z, guides: [{ axis: "x"|"z", value, from, to }] }.
export function alignTo(pos, others, snap = PLACE.snap) {
  let x = pos.x,
    z = pos.z,
    bestX = null,
    bestZ = null;
  for (const o of others) {
    const dx = Math.abs(o.x - pos.x),
      dz = Math.abs(o.z - pos.z);
    if (dx <= snap && (!bestX || dx < bestX.d)) bestX = { d: dx, o };
    if (dz <= snap && (!bestZ || dz < bestZ.d)) bestZ = { d: dz, o };
  }
  const guides = [];
  if (bestX) {
    x = bestX.o.x;
    const zs = others.filter((o) => Math.abs(o.x - x) < 1e-6).map((o) => o.z);
    guides.push({ axis: "x", value: x, from: Math.min(z, ...zs) - 1, to: Math.max(z, ...zs) + 1 });
  }
  if (bestZ) {
    z = bestZ.o.z;
    const xs = others.filter((o) => Math.abs(o.z - z) < 1e-6).map((o) => o.x);
    guides.push({ axis: "z", value: z, from: Math.min(x, ...xs) - 3, to: Math.max(x, ...xs) + 3 });
  }
  return { x, z, guides };
}
