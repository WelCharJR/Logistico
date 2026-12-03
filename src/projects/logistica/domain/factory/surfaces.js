import { nextSurfaceId } from "./ids.js";

export const SURFACE_MIN = 4;
export const ROAD = { min: 4, max: 30, width: 8 };
export const MAX_SURFACES = 500;
export const SURFACE_KINDS = {
  road: { label: "Rua" },
  runway: { label: "Pista", size: [1000, 45], max: [5000, 60] },
  taxiway: { label: "Taxiway", size: [300, 23], max: [800, 800] },
  pavement: { label: "Pavimento", size: [60, 40], max: [800, 800] },
  parking: { label: "Estacionamento", size: [40, 30], max: [800, 800] },
  bus_stop: { label: "Ponto de ônibus", size: [40, 15], max: [800, 800] },
  dirt_runway: { label: "Pista de terra", size: [1800, 30], max: [5000, 60] },
};

// Camadas do terreno, de baixo para cima (desenho e surfaceAt).
export const SURFACE_LAYERS = [["pavement", "parking"], ["runway", "taxiway", "dirt_runway", "bus_stop"], ["road"]];

export const surfacesOf = (factory) => factory?.site?.surfaces ?? [];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const size = (v, max, fallback) => clamp(Number.isFinite(v) ? v : fallback, SURFACE_MIN, max);
const idOf = (raw) => (typeof raw.id === "string" && raw.id ? raw.id : undefined);

function sanitizeRoad(raw) {
  if (!Array.isArray(raw.points)) return null;
  const points = [];
  for (const p of raw.points) {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    const q = [Math.round(p[0]), Math.round(p[1])].map((n) => n + 0); // + 0 tira o -0
    const last = points[points.length - 1];
    if (!last || last[0] !== q[0] || last[1] !== q[1]) points.push(q);
  }
  if (points.length < 2) return null;
  const width = clamp(Number.isFinite(raw.width) ? raw.width : ROAD.width, ROAD.min, ROAD.max);
  return { id: idOf(raw), kind: "road", points, closed: raw.closed === true && points.length >= 3, width };
}

export function sanitizeSurface(raw) {
  if (!raw || typeof raw.kind !== "string" || !Object.hasOwn(SURFACE_KINDS, raw.kind)) return null;
  if (raw.kind === "road") return sanitizeRoad(raw);
  if (![raw.x, raw.z, raw.rotation].every(Number.isFinite)) return null;
  const { size: def, max } = SURFACE_KINDS[raw.kind];
  return {
    id: idOf(raw),
    kind: raw.kind,
    x: raw.x,
    z: raw.z,
    width: size(raw.width, max[0], def[0]),
    depth: size(raw.depth, max[1], def[1]),
    rotation: raw.rotation,
  };
}

// Id repetido ou ausente ganha o próximo S-NN livre; passando de 500, o excesso é descartado e contado.
export function sanitizeSurfaces(list) {
  const surfaces = [];
  let dropped = 0;
  if (!Array.isArray(list)) return { surfaces, dropped };
  for (const raw of list) {
    const s = sanitizeSurface(raw);
    if (!s || surfaces.length >= MAX_SURFACES) {
      dropped++;
      continue;
    }
    const taken = !s.id || surfaces.some((x) => x.id === s.id);
    surfaces.push({ ...s, id: taken ? nextSurfaceId(surfaces) : s.id });
  }
  return { surfaces, dropped };
}
