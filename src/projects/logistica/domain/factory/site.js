// Regras do pátio (puras): colisão com folga, encaixe na grade, criar/mover/editar/apagar prédios.
import { nextBuildingId } from "./ids.js";
import { makeHangar, layoutOf } from "./factory.js";
import { sanitizeHall, minHallFor } from "../hangar/hallSize.js";

export const SITE = { grid: 1, clearance: 6, margin: 40, freeStepDeg: 5 };

const emptyHangarLayout = () => ({ kanbans: [], areas: [], paths: [], hall: { width: 60, depth: 44 } });
const EPS = 1e-9;
const clean = (n) => (Object.is(n, -0) ? 0 : n);

// Convenção: largura ao longo do x local, profundidade ao longo do z local; rotation em graus,
// girada em torno de y como THREE rotation.y (positivo = anti-horário visto de cima):
// x' = x·cos + z·sin ; z' = −x·sin + z·cos.
function corners(b, grow = 0) {
  const hw = b.width / 2 + grow;
  const hd = b.depth / 2 + grow;
  const r = ((b.rotation || 0) * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, z]) => [b.x + x * c + z * s, b.z - x * s + z * c]);
}

export const footprint = (building) => corners(building);

// Teste de eixos separadores, simétrico: os DOIS retângulos crescem clearance/2 em cada lado (no
// próprio referencial), então só não colide quem fica a `clearance` m ou mais; encostar exatamente
// na folga não é colisão. Crescer retângulos é mais rígido que um afastamento euclidiano de 6 m
// nos cantos (com rotações não alinhadas, a folga nos cantos pode passar de 6 m).
export function overlaps(a, b, clearance = SITE.clearance) {
  const pa = corners(a, clearance / 2);
  const pb = corners(b, clearance / 2);
  for (const poly of [pa, pb]) {
    for (let i = 0; i < 4; i++) {
      const [x1, z1] = poly[i];
      const [x2, z2] = poly[(i + 1) % 4];
      const ax = z1 - z2;
      const az = x2 - x1;
      const proj = (pts) => pts.map(([x, z]) => x * ax + z * az);
      const p = proj(pa);
      const q = proj(pb);
      if (Math.max(...p) <= Math.min(...q) + EPS || Math.max(...q) <= Math.min(...p) + EPS) return false;
    }
  }
  return true;
}

export function snapPose({ x, z, rotation }, { free = false } = {}) {
  const g = SITE.grid;
  const step = free ? SITE.freeStepDeg : 90;
  const rot = ((Math.round((((rotation % 360) + 360) % 360) / step) * step) % 360 + 360) % 360;
  return { x: clean(Math.round(x / g) * g), z: clean(Math.round(z / g) * g), rotation: clean(rot) };
}

const find = (factory, id) => factory.buildings.find((b) => b.id === id);
const collides = (building, buildings) => buildings.some((o) => o.id !== building.id && overlaps(building, o));

export function canPlace(factory, id, pose) {
  const b = find(factory, id);
  return !!b && !collides({ ...b, x: pose.x, z: pose.z, rotation: pose.rotation ?? b.rotation }, factory.buildings);
}

export function moveBuilding(factory, id, pose) {
  const b = find(factory, id);
  if (!b) return null;
  const moved = { ...b, x: pose.x, z: pose.z, rotation: pose.rotation ?? b.rotation };
  if (collides(moved, factory.buildings)) return null;
  return { ...factory, buildings: factory.buildings.map((o) => (o.id === id ? moved : o)) };
}

// Espiral quadrada de passo 10 m a partir de (0,0): anel 0, anel 1, anel 2…
function* spiral(step = 10, maxRing = 60) {
  yield [0, 0];
  for (let k = 1; k <= maxRing; k++) {
    for (let i = -k; i <= k; i++) {
      for (let j = -k; j <= k; j++) if (Math.max(Math.abs(i), Math.abs(j)) === k) yield [i * step, j * step];
    }
  }
}

export function addHangar(factory, { name } = {}) {
  const id = nextBuildingId(factory.buildings);
  const n = Number(id.replace(/\D/g, ""));
  const base = makeHangar(emptyHangarLayout(), { id, name: name ?? `Hangar ${n}` });
  for (const [x, z] of spiral()) {
    const b = { ...base, x, z };
    if (!collides(b, factory.buildings)) return { factory: { ...factory, buildings: [...factory.buildings, b] }, id };
  }
  throw new Error("Sem espaço livre no pátio");
}

export function updateBuilding(factory, id, patch) {
  const b = find(factory, id);
  if (!b) return null;
  const next = { ...b };
  if (patch.name !== undefined) next.name = patch.name;
  if (patch.gates !== undefined) {
    next.gates = {
      start: patch.gates.start === undefined ? b.gates.start : Boolean(patch.gates.start),
      end: patch.gates.end === undefined ? b.gates.end : Boolean(patch.gates.end),
    };
  }
  if (patch.docks !== undefined) next.docks = Number.isFinite(patch.docks) ? Math.min(2, Math.max(0, Math.round(patch.docks))) : b.docks;
  if (patch.width !== undefined || patch.depth !== undefined) {
    const asked = sanitizeHall({ width: patch.width ?? b.width, depth: patch.depth ?? b.depth });
    const min = minHallFor(layoutOf(b));
    Object.assign(next, sanitizeHall({ width: Math.max(asked.width, min.width), depth: Math.max(asked.depth, min.depth) }));
    if (collides(next, factory.buildings)) return null;
  }
  return { ...factory, buildings: factory.buildings.map((o) => (o.id === id ? next : o)) };
}

export function removeBuilding(factory, id) {
  if (factory.buildings.length <= 1 || !find(factory, id)) return null;
  return { ...factory, buildings: factory.buildings.filter((b) => b.id !== id) };
}

// Desfazer/refazer do pátio: volta as cascas (posição, giro, nome, tamanho, portões, docas e a
// lista de prédios) da foto `snapshot`, mas o conteúdo de cada prédio que ainda existe é o de
// agora (o histórico do pátio não desfaz kanbans). O tamanho nunca fica menor que o conteúdo.
export function restoreSite(snapshot, current) {
  const buildings = snapshot.buildings.map((s) => {
    const now = find(current, s.id);
    if (!now) return s;
    const min = minHallFor(layoutOf(now));
    return { ...s, content: now.content, ...sanitizeHall({ width: Math.max(s.width, min.width), depth: Math.max(s.depth, min.depth) }) };
  });
  return { ...current, buildings };
}

const overlapPairs = (list) => {
  const pairs = new Set();
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (overlaps(list[i], list[j])) pairs.add([list[i].id, list[j].id].sort().join("|"));
  return pairs;
};

// restoreSite que recusa (null) a foto se ela criar um par de prédios a menos de 6 m que já não
// estivesse assim na fábrica de agora (pares que já encostavam não bloqueiam o restante).
export function restoreSiteChecked(snapshot, current) {
  const next = restoreSite(snapshot, current);
  const before = overlapPairs(current.buildings);
  for (const pair of overlapPairs(next.buildings)) if (!before.has(pair)) return null;
  return next;
}

export function siteBounds(factory) {
  const pts = factory.buildings.flatMap(footprint);
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  const m = SITE.margin;
  return { minX: Math.min(...xs) - m, maxX: Math.max(...xs) + m, minZ: Math.min(...zs) - m, maxZ: Math.max(...zs) + m };
}
