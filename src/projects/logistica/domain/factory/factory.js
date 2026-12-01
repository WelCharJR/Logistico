import { normalizeLayout } from "../hangar/layout.js";
import { sanitizeHall } from "../hangar/hallSize.js";
import { nextBuildingId } from "./ids.js";

export function makeHangar(layout, { id = "H-01", name = "Hangar 1", x = 0, z = 0, rotation = 0 } = {}) {
  const { hall, gates, docks, ...content } = layout;
  const { width, depth } = sanitizeHall(hall);
  return { id, type: "hangar", name, x, z, rotation, width, depth, gates: { start: true, end: true }, docks: 2, model: null, content };
}

export const layoutOf = (building) => ({
  ...building.content,
  hall: { width: building.width, depth: building.depth },
  gates: building.gates,
  docks: building.docks,
});

export const makeFactory = (buildings) => ({ version: 2, site: { ground: "grass" }, buildings });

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

const validBuilding = (b) =>
  b && typeof b.id === "string" && b.content && isList(b.content.kanbans) && isList(b.content.areas) && isList(b.content.paths);

const gate = (v) => (v === undefined || v === null ? true : Boolean(v));
const docksOf = (v) => (Number.isFinite(v) ? Math.min(2, Math.max(0, Math.round(v))) : 2);

function sanitizeBuilding(b, id) {
  const layout = normalizeLayout({ ...b.content, hall: { width: b.width, depth: b.depth } });
  layout.kanbans = layout.kanbans.map((k) => ({ ...k, rotation: Number(k.rotation) || 0 }));
  const base = makeHangar(layout, {
    id,
    name: typeof b.name === "string" ? b.name : "Hangar 1",
    x: Number.isFinite(b.x) ? b.x : 0,
    z: Number.isFinite(b.z) ? b.z : 0,
    rotation: Number.isFinite(b.rotation) ? b.rotation : 0,
  });
  return {
    ...base,
    type: typeof b.type === "string" ? b.type : "hangar",
    gates: { start: gate(b.gates?.start), end: gate(b.gates?.end) },
    docks: docksOf(b.docks),
    model: b.model ?? null,
  };
}

// Devolve { factory, dropped } ou null (versão errada, ou nenhum prédio aproveitável).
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
      const id = buildings.some((x) => x.id === b.id) ? nextBuildingId(buildings) : b.id;
      buildings.push(sanitizeBuilding(b, id));
    } catch {
      dropped++;
    }
  }
  if (buildings.length === 0) return null;
  return { factory: { version: 2, site: { ground: raw.site?.ground ?? "grass" }, buildings }, dropped };
}
