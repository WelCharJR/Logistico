// Regras puras das peças de terreno: criar, mover, editar, apagar e achar a peça sob um ponto.
import { nextSurfaceId } from "./ids.js";
import { snapPose } from "./site.js";
import { MAX_SURFACES, SURFACE_KINDS, sanitizeSurface, surfacesOf } from "./surfaces.js";

const withSurfaces = (factory, surfaces) => ({ ...factory, site: { ...factory.site, surfaces } });
const replace = (factory, id, s) => withSurfaces(factory, surfacesOf(factory).map((o) => (o.id === id ? s : o)));
const find = (factory, id) => surfacesOf(factory).find((s) => s.id === id);
const isRoad = (s) => s.kind === "road";

function append(factory, raw) {
  const list = surfacesOf(factory);
  if (list.length >= MAX_SURFACES) return null;
  const s = sanitizeSurface(raw);
  if (!s) return null;
  const id = nextSurfaceId(list);
  return { factory: withSurfaces(factory, [...list, { ...s, id }]), id };
}

export function addSurface(factory, kind, at = { x: 0, z: 0 }) {
  if (kind === "road" || !Object.hasOwn(SURFACE_KINDS, kind)) return null;
  const [width, depth] = SURFACE_KINDS[kind].size;
  const { x, z } = snapPose({ x: at.x, z: at.z, rotation: 0 });
  return append(factory, { kind, x, z, rotation: 0, width, depth });
}

export const addRoad = (factory, { points, closed, width }) => append(factory, { kind: "road", points, closed, width });

// Desloca na grade de 1 m (a rua inteira; o retângulo volta à grade); rotation (opcional) gira só
// retângulos, em passo livre. NaN ou infinito: null.
export function moveSurface(factory, id, { dx, dz, rotation } = {}) {
  const s = find(factory, id);
  if (!s || !Number.isFinite(dx) || !Number.isFinite(dz) || (rotation !== undefined && !Number.isFinite(rotation))) return null;
  if (isRoad(s)) {
    const [gx, gz] = [Math.round(dx), Math.round(dz)];
    return replace(factory, id, { ...s, points: s.points.map(([x, z]) => [x + gx + 0, z + gz + 0]) });
  }
  const at = snapPose({ x: s.x + dx, z: s.z + dz, rotation: 0 });
  const pose = rotation === undefined ? { x: at.x, z: at.z, rotation: s.rotation } : snapPose({ x: at.x, z: at.z, rotation }, { free: true });
  return replace(factory, id, { ...s, ...pose });
}

export function updateSurface(factory, id, patch) {
  const s = find(factory, id);
  if (!s) return null;
  const raw = { ...s };
  if (patch.width !== undefined) raw.width = patch.width;
  if (!isRoad(s) && patch.depth !== undefined) raw.depth = patch.depth;
  if (isRoad(s) && patch.closed !== undefined) {
    if (patch.closed === true && s.points.length < 3) return null;
    raw.closed = patch.closed === true;
  }
  const next = sanitizeSurface(raw);
  return next ? replace(factory, id, { ...next, id }) : null;
}

export function removeSurface(factory, id) {
  if (!find(factory, id)) return null;
  return withSurfaces(factory, surfacesOf(factory).filter((s) => s.id !== id));
}

function distToSegment(px, pz, [ax, az], [bx, bz]) {
  const vx = bx - ax;
  const vz = bz - az;
  const len2 = vx * vx + vz * vz;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / len2));
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

function onRoad(s, { x, z }) {
  const pts = s.closed ? [...s.points, s.points[0]] : s.points;
  for (let i = 0; i + 1 < pts.length; i++) if (distToSegment(x, z, pts[i], pts[i + 1]) < s.width / 2 + 2) return true;
  return false;
}

function inRect(s, { x, z }) {
  const r = (s.rotation * Math.PI) / 180;
  const c = Math.cos(r);
  const n = Math.sin(r);
  const dx = x - s.x;
  const dz = z - s.z;
  return Math.abs(dx * c - dz * n) <= s.width / 2 && Math.abs(dx * n + dz * c) <= s.depth / 2;
}

const LAYERS = [["road"], ["runway", "taxiway"], ["pavement", "parking"]];

// Ruas primeiro, depois pista/taxiway, por último pavimento/estacionamento; em cada camada ganha a última da lista.
export function surfaceAt(factory, pt) {
  const list = surfacesOf(factory);
  for (const kinds of LAYERS) {
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      if (kinds.includes(s.kind) && (isRoad(s) ? onRoad(s, pt) : inRect(s, pt))) return s.id;
    }
  }
  return null;
}
