// Fábrica da planta de Gavião Peixoto, a partir dos dados medidos (gpxBuildings.js e gpxTerrain.js).
import { makeFactory, makeHangar, sanitizeFactory } from "../factory/factory.js";
import { makeBuilding } from "../factory/buildingTypes.js";
import { GPX_BUILDINGS } from "./gpxBuildings.js";
import { GPX_SURFACES } from "./gpxTerrain.js";
import { exampleKanbans } from "./exampleKanbans.js";

// Ordena do norte para o sul em faixas de 20 m (z / 20 arredondado) e, na mesma faixa, de oeste para
// leste; numera `${prefix}-01`, `${prefix}-02`… sem mudar a lista recebida.
export function numberByPosition(list, prefix) {
  const key = (item) => [Math.round(item.z / 20), item.x];
  return [...list]
    .sort((a, b) => {
      const [ka, kb] = [key(a), key(b)];
      return ka[0] - kb[0] || ka[1] - kb[1];
    })
    .map((item, i) => ({ ...item, id: `${prefix}-${String(i + 1).padStart(2, "0")}` }));
}

// Centro de uma peça de terreno: o retângulo tem x/z; a rua usa a média dos pontos.
const surfaceCenter = (s) =>
  s.kind === "road" ? { x: s.points.reduce((t, p) => t + p[0], 0) / s.points.length, z: s.points.reduce((t, p) => t + p[1], 0) / s.points.length } : { x: s.x, z: s.z };

// Conteúdo do hangar: kanbans de exemplo junto do fundo (quando a linha tem `examples`), sem áreas nem caminhos.
const hallContent = ({ width, depth, height, examples }, now) => ({
  kanbans: examples ? exampleKanbans({ width, depth }, examples, now) : [],
  areas: [],
  paths: [],
  hall: { width, depth, height },
});

const hangar = (now) => (row) => makeHangar(hallContent(row, now), { id: row.id, name: row.name, x: row.x, z: row.z, rotation: 0, group: row.group });

const other = ({ id, type, name, x, z, width, depth, height, rotation = 0, group }) => makeBuilding(type, { id, name, x, z, rotation, width, depth, height, group });

// now: data das conferências das caixas de exemplo (o mesmo now dá a mesma planta).
export function gaviaoPeixotoFactory(now = Date.now()) {
  const hangars = numberByPosition(GPX_BUILDINGS.filter((b) => b.type === "hangar"), "H").map(hangar(now));
  const others = numberByPosition(GPX_BUILDINGS.filter((b) => b.type !== "hangar"), "P").map(other);
  const surfaces = numberByPosition(GPX_SURFACES.map((s, i) => ({ ...surfaceCenter(s), i })), "S").map(({ id, i }) => ({ ...GPX_SURFACES[i], id }));
  const r = sanitizeFactory(makeFactory([...hangars, ...others], surfaces));
  if (!r || r.dropped > 0) throw new Error("Planta de Gavião Peixoto inválida");
  return r.factory;
}
