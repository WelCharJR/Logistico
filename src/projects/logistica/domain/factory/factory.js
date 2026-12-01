import { normalizeLayout } from "../hangar/layout.js";
import { sanitizeHall } from "../hangar/hallSize.js";

export function makeHangar(layout, { id = "H-01", name = "Hangar 1", x = 0, z = 0, rotation = 0 } = {}) {
  const { hall, ...content } = layout;
  const { width, depth } = sanitizeHall(hall);
  return { id, type: "hangar", name, x, z, rotation, width, depth, gates: { start: true, end: true }, docks: 2, model: null, content };
}

export const layoutOf = (building) => ({ ...building.content, hall: { width: building.width, depth: building.depth } });

export const makeFactory = (buildings) => ({ version: 2, site: { ground: "grass" }, buildings });

export const migrateV1 = (rawLayoutV1) => makeFactory([makeHangar(normalizeLayout(rawLayoutV1))]);

export function withLayout(factory, id, layout) {
  if (!factory.buildings.some((b) => b.id === id)) throw new Error(`Prédio ${id} não existe`);
  return {
    ...factory,
    buildings: factory.buildings.map((b) => {
      if (b.id !== id) return b;
      const { hall, ...content } = layout;
      return { ...b, ...sanitizeHall(hall), content };
    }),
  };
}

const isList = (v) => Array.isArray(v);

export function sanitizeFactory(raw) {
  if (!raw || raw.version !== 2 || !isList(raw.buildings) || raw.buildings.length === 0) return null;
  const valid = raw.buildings.every(
    (b) => b && typeof b.id === "string" && b.content && isList(b.content.kanbans) && isList(b.content.areas) && isList(b.content.paths),
  );
  if (!valid) return null;
  const buildings = raw.buildings.map((b) => {
    const layout = normalizeLayout({ ...b.content, hall: { width: b.width, depth: b.depth } });
    layout.kanbans = layout.kanbans.map((k) => ({ ...k, rotation: Number(k.rotation) || 0 }));
    const base = makeHangar(layout, {
      id: b.id,
      name: typeof b.name === "string" ? b.name : "Hangar 1",
      x: Number.isFinite(b.x) ? b.x : 0,
      z: Number.isFinite(b.z) ? b.z : 0,
      rotation: Number.isFinite(b.rotation) ? b.rotation : 0,
    });
    return {
      ...base,
      type: typeof b.type === "string" ? b.type : "hangar",
      gates: { start: b.gates?.start ?? true, end: b.gates?.end ?? true },
      docks: Number.isFinite(b.docks) ? b.docks : 2,
      model: b.model ?? null,
    };
  });
  return { version: 2, site: { ground: raw.site?.ground ?? "grass" }, buildings };
}
