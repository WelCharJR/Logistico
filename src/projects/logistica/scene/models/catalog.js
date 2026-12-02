import { BUILDING_TYPES, typeOf } from "../../domain/factory/buildingTypes.js";

// Catálogo de modelos 3D: chave -> { url, size: [comprimento, largura, altura] em metros, rotationY
// (graus, giro do modelo antes do encaixe), category (orçamento de triângulos) }. url: null desenha
// em código. Para ligar um modelo, otimize o GLB (scripts/optimize-model.mjs), ponha em
// public/models/ e troque a url aqui. Nesta etapa só as cascas do pátio usam o catálogo; o interior
// (estações, aeronaves, veículos, pessoas) já está listado para a próxima.
const entry = (size, category, url = null) => ({ url, size, rotationY: 0, category });

const catalog = {
  hangar: entry([60, 44, 10], "building"),
  ...Object.fromEntries(
    Object.entries(BUILDING_TYPES)
      .filter(([, t]) => t.size)
      .map(([key, t]) => [key, entry([...t.size], "building")]),
  ),
  kc390: entry([35, 35, 12], "aircraft"),
  tucano: entry([11.4, 11.1, 3.9], "aircraft"),
  "station-fuselage": entry([11, 10, 5], "unit"),
  "station-wing": entry([19, 7.5, 4], "unit"),
  "station-tail": entry([10, 13.5, 8], "unit"),
  "station-final": entry([36, 36, 12], "unit"),
  "station-jigs": entry([11, 7, 4], "unit"),
  forklift: entry([3.5, 1.2, 2.2], "unit"),
  truck: entry([16, 2.6, 4], "unit"),
  pallet: entry([1.2, 1, 0.15], "unit"),
  worker: entry([0.5, 0.5, 1.75], "unit"),
};

// Modelos de teste (só em desenvolvimento), gerados por scripts/make-test-models.mjs.
if (import.meta.env?.DEV) {
  const testUrl = (name) => import.meta.env.BASE_URL + "models/_test/" + name + ".glb";
  catalog["_test-gigante-torto"] = entry([60, 44, 10], "building", testUrl("gigante-torto"));
  catalog["_test-quebrado"] = entry([60, 44, 10], "building", testUrl("quebrado"));
}

export const MODEL_CATALOG = catalog;

// Entrada do modelo de um prédio (com a chave) ou null quando desenha em código: building.model se
// a chave existe no catálogo, senão o tipo do prédio.
export function entryFor(building) {
  const key = building?.model && Object.hasOwn(MODEL_CATALOG, building.model) ? building.model : typeOf(building?.type);
  const found = MODEL_CATALOG[key];
  return found?.url ? { key, ...found } : null;
}
