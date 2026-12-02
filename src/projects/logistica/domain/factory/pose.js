// Poses entre o pátio (mundo) e o referencial local de um hangar (puro, sem React/Three).
// Giro do prédio: mesma convenção de site.js, em graus, igual a THREE rotation.y:
// mundo = prédio + R(θ)·local, com x' = x·cos + z·sin ; z' = −x·sin + z·cos.
import { hallBounds } from "../hangar/hallSize.js";

const rad = (b) => (((b.rotation || 0) * Math.PI) / 180);
const clean = (n) => (Object.is(n, -0) ? 0 : n);

// Normaliza para −π…π.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function toWorld(b, { x, z }) {
  const r = rad(b);
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: b.x + x * c + z * s, z: b.z - x * s + z * c };
}

export function toLocal(b, { x, z }) {
  const r = rad(b);
  const c = Math.cos(r);
  const s = Math.sin(r);
  const dx = x - b.x;
  const dz = z - b.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

// Convenção de `angle` (viewRef dos dois palcos): a câmera fica em alvo + (sin a, cos a)·raio
// (x, z) e olha para o alvo. Como (sin a, cos a) gira com o prédio (x' = x·cos θ + z·sin θ),
// girar o prédio de +θ soma +θ ao angle: mundo = local + θ; local = mundo − θ.
export function viewToWorld(b, view) {
  const p = toWorld(b, view);
  return { ...view, angle: wrap(view.angle + rad(b)), x: p.x, z: p.z };
}

export function viewToLocal(b, view) {
  const p = toLocal(b, view);
  return { ...view, angle: wrap(view.angle - rad(b)), x: p.x, z: p.z };
}

// Abertura mais perto de `cameraWorld`: portões (centro das pontas esquerda/direita, só os que
// existem) ou, sem portões, a porta de pessoal (centro da frente, maxZ). Devolve o centro em
// coordenadas do mundo e `facing`: o `angle` (mesma convenção das vistas) da câmera posta do lado
// de fora, de modo que olhe para dentro — start = −π/2, end = +π/2, porta = 0 (+ giro do prédio).
export function entryPoint(b, cameraWorld) {
  const hall = hallBounds({ width: b.width, depth: b.depth }, { gates: b.gates, docks: b.docks });
  const options = [];
  if (hall.gates.start) options.push({ local: { x: hall.minX, z: 0 }, angle: -Math.PI / 2 });
  if (hall.gates.end) options.push({ local: { x: hall.maxX, z: 0 }, angle: Math.PI / 2 });
  if (!options.length) options.push({ local: { x: 0, z: hall.maxZ }, angle: 0 });
  let best = null;
  for (const o of options) {
    const w = toWorld(b, o.local);
    const d = Math.hypot(w.x - cameraWorld.x, w.z - cameraWorld.z);
    if (!best || d < best.d) best = { d, w, angle: o.angle };
  }
  return { x: clean(best.w.x), z: clean(best.w.z), facing: wrap(best.angle + rad(b)) };
}
