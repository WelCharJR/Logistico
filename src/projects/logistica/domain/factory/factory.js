import { normalizeLayout } from "../hangar/layout.js";
import { sanitizeHall } from "../hangar/hallSize.js";
import { nextBuildingId } from "./ids.js";
import { BUILDING_TYPES, groupOf, isHangar, makeBuilding, typeOf } from "./buildingTypes.js";
import { sanitizeSurfaces } from "./surfaces.js";

export function makeHangar(layout, { id = "H-01", name = "Hangar 1", x = 0, z = 0, rotation = 0, group } = {}) {
  const { hall, gates, docks, ...content } = layout;
  const { width, depth, height } = sanitizeHall(hall);
  const g = groupOf(group);
  return { id, type: "hangar", name, x, z, rotation, width, depth, height, gates: { start: true, end: true }, docks: 2, model: null, content, ...(g ? { group: g } : {}) };
}

export const layoutOf = (building) => ({
  ...building.content,
  hall: { width: building.width, depth: building.depth, height: building.height },
  gates: building.gates,
  docks: building.docks,
});

export const makeFactory = (buildings, surfaces = [], ground = "grass") => ({ version: 2, site: { ground, surfaces }, buildings });

export const migrateV1 = (rawLayoutV1) => makeFactory([makeHangar(normalizeLayout(rawLayoutV1))]);

export function withLayout(factory, id, layout) {
  if (!factory.buildings.some((b) => b.id === id)) throw new Error(`Prédio ${id} não existe`);
  return {
    ...factory,
    buildings: factory.buildings.map((b) => {
      if (b.id !== id) return b;
      const { hall, gates, docks, ...content } = layout;
      const next = { ...b, ...sanitizeHall(hall), content };
      if (gates !== undefined) next.gates = { start: gate(gates?.start), end: gate(gates?.end) };
      if (docks !== undefined) next.docks = docksOf(docks);
      return next;
    }),
  };
}

const isList = (v) => Array.isArray(v);

const hasContent = (b) => b.content && isList(b.content.kanbans) && isList(b.content.areas) && isList(b.content.paths);
const validBuilding = (b) => b && typeof b.id === "string" && (typeOf(b.type) !== "hangar" || hasContent(b));

const gate = (v) => (v === undefined || v === null ? true : Boolean(v));
const docksOf = (v) => (Number.isFinite(v) ? Math.min(2, Math.max(0, Math.round(v))) : 2);

function sanitizeBuilding(b, id) {
  const layout = normalizeLayout({ ...b.content, hall: { width: b.width, depth: b.depth, height: b.height } });
  layout.kanbans = layout.kanbans.map((k) => ({ ...k, rotation: Number(k.rotation) || 0 }));
  const base = makeHangar(layout, {
    id,
    name: typeof b.name === "string" ? b.name : "Hangar 1",
    x: Number.isFinite(b.x) ? b.x : 0,
    z: Number.isFinite(b.z) ? b.z : 0,
    rotation: Number.isFinite(b.rotation) ? b.rotation : 0,
    group: b.group,
  });
  return {
    ...base,
    type: "hangar",
    gates: { start: gate(b.gates?.start), end: gate(b.gates?.end) },
    docks: docksOf(b.docks),
    model: modelOf(b.model),
  };
}

const modelOf = (v) => (typeof v === "string" && v.length > 0 && v.length <= 40 ? v : null);

function sanitizeOther(b, id) {
  const num = (v) => (Number.isFinite(v) ? v : 0);
  const type = typeOf(b.type);
  const name = typeof b.name === "string" ? b.name : BUILDING_TYPES[type].label;
  return makeBuilding(type, { id, name, x: num(b.x), z: num(b.z), rotation: num(b.rotation), width: b.width, depth: b.depth, height: b.height, model: modelOf(b.model), group: b.group });
}

// Devolve { factory, dropped } ou null (versão errada, ou nenhum hangar aproveitável).
// Prédios inválidos são descartados e contados; id repetido ganha o próximo livre.
export function sanitizeFactory(raw) {
  if (!raw || raw.version !== 2 || !isList(raw.buildings)) return null;
  const buildings = [];
  let dropped = 0;
  for (const b of raw.buildings) {
    if (!validBuilding(b)) {
      dropped++;
      continue;
    }
    try {
      const hangar = typeOf(b.type) === "hangar";
      const id = buildings.some((x) => x.id === b.id) ? nextBuildingId(buildings, hangar ? "H" : "P") : b.id;
      buildings.push(hangar ? sanitizeBuilding(b, id) : sanitizeOther(b, id));
    } catch {
      dropped++;
    }
  }
  if (!buildings.some(isHangar)) return null;
  const s = sanitizeSurfaces(raw.site?.surfaces);
  return { factory: makeFactory(buildings, s.surfaces, raw.site?.ground ?? "grass"), dropped: dropped + s.dropped };
}
