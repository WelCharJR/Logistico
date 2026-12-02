// Tipos de prédio. size = [largura, profundidade, altura] em metros. O hangar tem medidas próprias (hall).
export const BUILDING_TYPES = {
  hangar: { label: "Hangar" },
  refeitorio: { label: "Refeitório", size: [40, 30, 7] },
  bombeiros: { label: "Bombeiros", size: [30, 20, 8] },
  auditorio: { label: "Auditório", size: [36, 28, 12] },
  servicos: { label: "Centro de serviços", size: [40, 24, 9] },
  escritorio: { label: "Escritório", size: [30, 18, 12] },
  predio: { label: "Prédio", size: [24, 16, 8] },
};

export const OTHER_LIMITS = { width: [8, 200], depth: [8, 200], height: [3, 40] };

export const isHangar = (b) => typeOf(b?.type) === "hangar";
export const hangarsOf = (factory) => factory.buildings.filter(isHangar);

export function typeOf(raw) {
  if (raw === undefined || raw === null) return "hangar";
  return typeof raw === "string" && Object.hasOwn(BUILDING_TYPES, raw) ? raw : "predio";
}

const clampTo = ([lo, hi], v, fallback) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);

// Só para tipos que não são hangar (um tipo hangar cai em "predio").
export function makeBuilding(type, { id, name, x = 0, z = 0, rotation = 0, width, depth, height, model = null } = {}) {
  const key = typeOf(type) === "hangar" ? "predio" : typeOf(type);
  const [w, d, h] = BUILDING_TYPES[key].size;
  return {
    id,
    type: key,
    name,
    x,
    z,
    rotation,
    width: clampTo(OTHER_LIMITS.width, width, w),
    depth: clampTo(OTHER_LIMITS.depth, depth, d),
    height: clampTo(OTHER_LIMITS.height, height, h),
    model,
  };
}
