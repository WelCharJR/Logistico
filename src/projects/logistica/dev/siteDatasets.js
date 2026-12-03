// Conjunto de teste do pátio com os prédios novos e o terreno (só em desenvolvimento): parte da
// fábrica de 10 hangares (?data=factory) e acrescenta um prédio de cada tipo novo e uma peça de
// cada tipo de terreno. É o conjunto da medição de chamadas de desenho (teto: base + 20 na etapa 1,
// mais 3 por tipo da planta na etapa 2).
import { makeBuilding } from "../domain/factory/buildingTypes.js";
import { gaviaoPeixotoFactory } from "../domain/demo/gaviaoPeixoto.js";

// Fileira em z = −90, da esquerda para a direita, com 20 m entre um prédio e o outro.
const ROW = [
  ["refeitorio", "Refeitório 1"],
  ["bombeiros", "Bombeiros 1"],
  ["auditorio", "Auditório 1"],
  ["servicos", "Centro de serviços 1"],
  ["escritorio", "Escritório 1"],
  ["predio", "Prédio 1"],
  ["pintura", "Pintura 1"],
  ["fabrica_moveis", "Fábrica de móveis 1"],
  ["subestacao", "Subestação 1"],
  ["monumento", "Monumento 1"],
  ["cobertura", "Cobertura 1"],
];

// Anel de 8 pontos (rotatória) de raio ~20 m em volta de (cx, cz), na grade de 1 m.
const ring = (cx, cz) =>
  [[20, 0], [14, 14], [0, 20], [-14, 14], [-20, 0], [-14, -14], [0, -20], [14, -14]].map(([x, z]) => [cx + x, cz + z]);

export function factoryTerrain(base) {
  let x = 0;
  const others = ROW.map(([type, name], i) => {
    const b = makeBuilding(type, { id: "P-" + String(i + 1).padStart(2, "0"), name, z: -90 });
    const at = x + b.width / 2;
    x += b.width + 20;
    return { ...b, x: at };
  });
  const surfaces = [
    // rua aberta de 3 pontos: o trecho em x = 80 passa por baixo dos hangares H-02 e H-07
    { id: "S-01", kind: "road", width: 8, points: [[-80, -40], [80, -40], [80, 140]], closed: false },
    { id: "S-02", kind: "road", width: 8, points: ring(-100, 32), closed: true },
    { id: "S-03", kind: "runway", x: 160, z: 260, rotation: 0, width: 3500, depth: 45 },
    { id: "S-04", kind: "taxiway", x: 440, z: 180, rotation: 90, width: 140, depth: 23 },
    { id: "S-05", kind: "pavement", x: 160, z: 140, rotation: 0, width: 300, depth: 40 },
    { id: "S-06", kind: "parking", x: -60, z: -90, rotation: 0, width: 40, depth: 30 },
    { id: "S-07", kind: "bus_stop", x: -60, z: -56, rotation: 0, width: 40, depth: 15 },
    { id: "S-08", kind: "dirt_runway", x: 160, z: 340, rotation: 0, width: 1800, depth: 30 },
  ];
  return { ...base, site: { ...base.site, surfaces }, buildings: [...base.buildings, ...others] };
}

// Conjunto dos modelos de teste (?data=factory-models): a fábrica de 10 hangares com H-02 e o
// refeitório ligados ao modelo gigante, girado e fora do centro (prova o encaixe) e o escritório ao
// modelo corrompido (prova a queda para o código). H-01 fica sem modelo.
export function factoryModels(base) {
  const others = [
    makeBuilding("refeitorio", { id: "P-01", name: "Refeitório (modelo de teste)", x: 20, z: -90, model: "_test-gigante-torto" }),
    makeBuilding("escritorio", { id: "P-02", name: "Escritório (modelo quebrado)", x: 100, z: -90, model: "_test-quebrado" }),
  ];
  const buildings = base.buildings.map((b) => (b.id === "H-02" ? { ...b, model: "_test-gigante-torto" } : b));
  warnIfNoTestModels();
  return { ...base, buildings: [...buildings, ...others] };
}

// Os GLBs de teste não vão para o git: sem eles o conjunto só avisa (o prédio fica em código).
let checked = false;
function warnIfNoTestModels() {
  if (checked || typeof fetch === "undefined") return;
  checked = true;
  const url = (import.meta.env?.BASE_URL ?? "/") + "models/_test/gigante-torto.glb";
  const warn = () => console.warn("Modelos de teste não encontrados em public/models/_test/: rode node scripts/make-test-models.mjs");
  fetch(url, { method: "HEAD" })
    .then((r) => {
      // o servidor de desenvolvimento responde index.html para o que não existe
      if (!r.ok || (r.headers.get("content-type") ?? "").includes("text/html")) warn();
    })
    .catch(warn);
}

// Planta de Gavião Peixoto (?data=planta): mostra a planta sem tocar na fábrica salva.
export const plantaDataset = () => gaviaoPeixotoFactory();
