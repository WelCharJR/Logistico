// Dados de teste de estresse (só em desenvolvimento): o mesmo formato do layout salvo, com os
// valores reais mais difíceis para a interface. Escolhidos por ?data=worst|empty|one|many|factory|factory-many|factory-terrain|factory-models|planta|demo na URL.
import { makeSlots, normalizeLayout } from "../domain/hangar/layout.js";
import { HALL_DEFAULT, hallBounds } from "../domain/hangar/hallSize.js";
import { makeFactory, makeHangar } from "../domain/factory/factory.js";
import { factoryModels, factoryTerrain, plantaDataset } from "./siteDatasets.js";
import { demoFactory } from "../domain/demo/demoFactory.js";

const DAY = 86400000;
const rect = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
const item = (code, name, qty, checkedDaysAgo = 2) => ({ code, name, qty, unit: "un", checkedDaysAgo });
const kanban = (id, name, x, z, items, extra = {}) => ({ id, name, x, z, slots: makeSlots(items), ...extra });
const fill = (n) => Array.from({ length: Math.ceil(n / 10) }, (_, i) => item("NAS1097-" + i, "Rebite escareado", Math.min(10, n - i * 10) * 10));

function worst() {
  const b = hallBounds(HALL_DEFAULT);
  return {
    hall: { ...HALL_DEFAULT },
    kanbans: [
      // nome longo e real (o primeiro da lista é o que aparece)
      kanban("K-4821", "Fixadores da longarina traseira — asa esquerda, lado externo (KC-390)", -20, -12, [item("NAS1097AD4-4", "Rebite escareado", 240)]),
      // nome apagado no campo de título (o input aceita vazio)
      kanban("K-9930", "", -8, -12, [item("MS21042L3", "Porca autofrenante", 10)]),
      // exatamente 1 caixa ocupada
      kanban("K-07", "Cola", 4, -12, [item("EC-2216", "Adesivo epóxi", 1)]),
      // código sem espaços, o jeito que muita gente nomeia
      kanban("K-1204", "PN-2025-ESTRUTURA-SECUNDARIA-FUSELAGEM-CENTRAL-REV-C", 16, -12, fill(300)),
      // emoji no começo do nome
      kanban("K-5512", "⚠️ Bloqueado — aguardando inspeção da qualidade", -20, 0, []),
      // lotado: 100%
      kanban("K-3377", "Peças do trem de pouso (Super Tucano)", 16, 0, fill(600)),
    ],
    areas: [
      { id: "A-48213", name: "Montagem final do Super Tucano — célula 2 (turno noturno, linha de exportação)", type: "final", aircraft: "tucano", progress: 85, status: "working", materials: ["NAS1611-012"], jigCheckedAt: Date.now() - 20 * DAY, points: rect(b.minX + 2, b.maxZ - 16, b.minX + 18, b.maxZ - 2) },
      { id: "A-9021", name: "", type: "generic", points: rect(b.minX + 22, b.maxZ - 10, b.minX + 30, b.maxZ - 4) },
      { id: "A-31", name: "Asa", type: "wing", aircraft: "kc390", progress: 33.333, status: "stopped", jigCheckedAt: Date.now() - 400 * DAY, points: rect(b.maxX - 22, b.maxZ - 10, b.maxX - 2, b.maxZ - 2) },
    ],
    paths: [
      { id: "P-1", name: "Estrada principal entre a doca 3 e a montagem final do Super Tucano (passagem de pedestres)", type: "pedestrian", width: 2.4, points: [{ x: b.minX + 2, z: 4 }, { x: b.maxX - 2, z: 4 }] },
      { id: "P-22", name: "Rota 2", type: "logistics", width: 1.25, points: [{ x: -4, z: -4 }, { x: -4, z: 10 }] },
    ],
  };
}

const one = () => ({
  hall: { ...HALL_DEFAULT },
  kanbans: [kanban("K-01", "Fixadores asa", 0, -6, [item("NAS1097", "Rebite escareado", 1)])],
  areas: [{ id: "A-1", name: "Área 1", type: "generic", points: rect(-26, 10, -18, 18) }],
  paths: [{ id: "P-1", name: "Estrada 1", type: "pedestrian", width: 2.4, points: [{ x: -20, z: 2 }, { x: 20, z: 2 }] }],
});

const empty = () => ({ hall: { ...HALL_DEFAULT }, kanbans: [], areas: [], paths: [] });

// Limite realista de um hangar grande: ~120 kanbans, 30 áreas, 40 caminhos, no maior galpão.
function many() {
  const hall = { width: 160, depth: 120 };
  const b = hallBounds(hall);
  const kanbans = Array.from({ length: 120 }, (_, i) => {
    const col = i % 12, row = Math.floor(i / 12);
    return kanban("K-" + String(1001 + i), "Kanban " + (i + 1) + (i % 7 === 0 ? " — fixadores e consumíveis da linha" : ""), b.minX + 12 + col * 11, b.minZ + 14 + row * 7, fill((i * 37) % 600));
  });
  const areas = Array.from({ length: 30 }, (_, i) => ({ id: "A-" + (2001 + i), name: "Área " + (i + 1), type: "generic", points: rect(b.minX + 4 + (i % 10) * 15, b.maxZ - 26 + Math.floor(i / 10) * 8, b.minX + 14 + (i % 10) * 15, b.maxZ - 20 + Math.floor(i / 10) * 8) }));
  const paths = Array.from({ length: 40 }, (_, i) => ({ id: "P-" + (i + 1), name: "Rota logística " + (i + 1), type: i % 2 ? "logistics" : "pedestrian", width: i % 2 ? 0.8 : 2.4, points: [{ x: b.minX + 4, z: b.minZ + 10 + i * 2 }, { x: b.minX + 6, z: b.minZ + 10 + i * 2 }] }));
  return { hall, kanbans, areas, paths };
}

// 10 hangares 60×44 em grade 5×2 com 20 m livres entre eles, 12 kanbans cada (medição de desempenho do pátio).
function factory10() {
  const kanbans = () => Array.from({ length: 12 }, (_, i) => kanban("K-" + (i + 1), "Kanban " + (i + 1), -22 + (i % 4) * 14, -12 + Math.floor(i / 4) * 12, fill((i * 53) % 300 + 10)));
  const buildings = Array.from({ length: 10 }, (_, i) => {
    const layout = normalizeLayout({ hall: { ...HALL_DEFAULT }, kanbans: kanbans(), areas: [], paths: [] });
    return makeHangar(layout, { id: "H-" + String(i + 1).padStart(2, "0"), name: "Hangar " + (i + 1), x: (i % 5) * 80, z: Math.floor(i / 5) * 64 });
  });
  return makeFactory(buildings);
}

// 2 hangares para medir a entrada: H-01 com os 120 kanbans de "many"; H-02 padrão, girado 90° e
// sem portões (a câmera entra pela porta de pessoal).
function factoryMany() {
  const big = makeHangar(normalizeLayout(many()), { id: "H-01", name: "Hangar grande" });
  const small = { ...makeHangar(normalizeLayout(one()), { id: "H-02", name: "Hangar sem portão", x: 0, z: 110, rotation: 90 }), gates: { start: false, end: false } };
  return makeFactory([big, small]);
}

export const DEV_DATASETS = { worst: "Pior caso", empty: "Vazio", one: "Um", many: "Muitos", factory: "Fábrica", "factory-many": "Fábrica cheia", "factory-terrain": "Fábrica com terreno", "factory-models": "Fábrica com modelos de teste", planta: "Planta de Gavião Peixoto", demo: "Demonstração de 2 hangares" };
const BUILD = { worst, empty, one, many };

// Conjunto pedido na URL (?data=...) ou null. Nunca em produção.
// `layout` (um hangar) ou `factory` (vários), conforme o conjunto.
export function devDataset() {
  if (!import.meta.env?.DEV || typeof location === "undefined") return null;
  const key = new URLSearchParams(location.search).get("data");
  if (key === "factory") return { key, factory: factory10() };
  if (key === "factory-many") return { key, factory: factoryMany() };
  if (key === "factory-terrain") return { key, factory: factoryTerrain(factory10()) }; // dev/siteDatasets.js
  if (key === "factory-models") return { key, factory: factoryModels(factory10()) };
  if (key === "planta") return { key, factory: plantaDataset() };
  if (key === "demo") return { key, factory: demoFactory() }; // a fábrica da primeira abertura antes da planta
  return BUILD[key] ? { key, layout: BUILD[key]() } : null;
}
