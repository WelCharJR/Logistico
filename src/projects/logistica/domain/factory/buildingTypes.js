// Tipos de prédio. size = [largura, profundidade, altura] em metros. O hangar tem medidas próprias (hall).
export const BUILDING_TYPES = {
  hangar: { label: "Hangar" },
  refeitorio: { label: "Refeitório", size: [40, 30, 7] },
  bombeiros: { label: "Bombeiros", size: [30, 20, 8] },
  auditorio: { label: "Auditório", size: [36, 28, 12] },
  servicos: { label: "Centro de serviços", size: [40, 24, 9] },
  escritorio: { label: "Escritório", size: [30, 18, 12] },
  predio: { label: "Prédio", size: [24, 16, 8] },
  pintura: { label: "Pintura", size: [60, 40, 14] },
  fabrica_moveis: { label: "Fábrica de móveis", size: [60, 40, 10] },
  subestacao: { label: "Subestação", size: [30, 20, 6] },
  monumento: { label: "Monumento", size: [10, 10, 6] },
  cobertura: { label: "Cobertura", size: [40, 10, 5] },
  torre: { label: "Torre de controle", size: [8, 8, 30], limits: { width: [6, 20], depth: [6, 20], height: [15, 50] } },
};

export const OTHER_LIMITS = { width: [8, 200], depth: [8, 200], height: [3, 40] };

// Limites de medida de um tipo que não é hangar: os próprios (torre) ou OTHER_LIMITS.
export const limitsOf = (type) => BUILDING_TYPES[typeOf(type)].limits ?? OTHER_LIMITS;

// Faixa azul no alto da fachada (padrão das fotos da planta): hangares, tipos industriais e
// qualquer prédio genérico de 2000 m² ou mais. Escritório, refeitório, auditório, bombeiros e o resto, não.
const BANDED = new Set(["pintura", "fabrica_moveis", "servicos"]);
export const hasFacadeBand = (b) =>
  isHangar(b) || BANDED.has(typeOf(b?.type)) || (typeOf(b?.type) === "predio" && b.width * b.depth >= 2000);

export const isHangar = (b) => typeOf(b?.type) === "hangar";
export const hangarsOf = (factory) => factory.buildings.filter(isHangar);

export function typeOf(raw) {
  if (raw === undefined || raw === null) return "hangar";
  return typeof raw === "string" && Object.hasOwn(BUILDING_TYPES, raw) ? raw : "predio";
}

// Grupo opcional (alas que podem encostar): texto não vazio de até 40 caracteres.
export const groupOf = (raw) => (typeof raw === "string" && raw.length > 0 && raw.length <= 40 ? raw : undefined);

const clampTo = ([lo, hi], v, fallback) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);

// Só para tipos que não são hangar (um tipo hangar cai em "predio").
export function makeBuilding(type, { id, name, x = 0, z = 0, rotation = 0, width, depth, height, model = null, group } = {}) {
  const key = typeOf(type) === "hangar" ? "predio" : typeOf(type);
  const [w, d, h] = BUILDING_TYPES[key].size;
  const lim = limitsOf(key);
  const g = groupOf(group);
  return {
    id,
    type: key,
    name,
    x,
    z,
    rotation,
    width: clampTo(lim.width, width, w),
    depth: clampTo(lim.depth, depth, d),
    height: clampTo(lim.height, height, h),
    model,
    ...(g ? { group: g } : {}),
  };
}
