// Tamanho do galpão: valores padrão, limites, predefinições e geometria derivada (bordas e docas).
// Altura das paredes (beiral) em passos de 0,5 m; sem altura (fábricas antigas) fica 8,5 m.
export const HALL_DEFAULT = { width: 60, depth: 44, height: 8.5 };
export const HALL_LIMITS = { width: [40, 300], depth: [30, 200], height: [6, 30] };
export const HALL_PRESETS = [
  { label: "Compacto", width: 60, depth: 44 },
  { label: "Médio", width: 80, depth: 56 },
  { label: "Grande", width: 100, depth: 70 },
  { label: "Extra", width: 140, depth: 90 },
];

const even = (n) => Math.ceil(n / 2) * 2;
const clamp = (n, [lo, hi]) => Math.min(hi, Math.max(lo, n));

const halfStep = (n) => Math.round(n * 2) / 2;

export function sanitizeHall(hall) {
  const pick = (value, key, round) => {
    const n = Number(value);
    return Number.isFinite(n) ? clamp(round(n), HALL_LIMITS[key]) : HALL_DEFAULT[key];
  };
  return { width: pick(hall?.width, "width", even), depth: pick(hall?.depth, "depth", even), height: pick(hall?.height, "height", halfStep) };
}

// Altura do portão de hangar: 2,3 m abaixo do beiral (6,2 m no hangar de 8,5 m), no máximo 14 m.
export const HANGAR_DOOR_MAX = 14;
export const hangarDoorHeight = (height) => Math.round(Math.min(HANGAR_DOOR_MAX, height - 2.3) * 100) / 100;

// Portões de hangar (folhas deslizantes) nas pontas do galpão (paredes esquerda e direita):
// ~66% da profundidade, deixando pelo menos 6 m de parede de cada lado.
export function hangarDoorWidth(depth) {
  return Math.max(16, Math.min(even(depth * 0.66), depth - 12));
}

// Bordas centradas na origem, portões nas pontas (gates.start = esquerda/minX, gates.end = direita/maxX)
// e até duas docas de caminhão na parede do fundo (a 8 m dos cantos; com uma só, ela fica à direita).
export function hallBounds(hall, { gates, docks = 2 } = {}) {
  const { width, depth, height } = sanitizeHall(hall);
  const half = width / 2;
  const count = Number.isFinite(docks) ? Math.min(2, Math.max(0, Math.round(docks))) : 2;
  const all = [-(half - 8), half - 8];
  return {
    width,
    depth,
    height,
    minX: -half,
    maxX: half,
    minZ: -depth / 2,
    maxZ: depth / 2,
    gates: { start: gates?.start ?? true, end: gates?.end ?? true },
    docks: all.slice(2 - count),
    hangarDoor: { width: hangarDoorWidth(depth), height: hangarDoorHeight(height) },
  };
}

// Paredes em corte, como numa maquete: a parede entre a câmera e o interior some (0), as outras
// ficam de pé (1). (dx, dz) é a direção horizontal para onde a câmera olha; vista de cima mostra tudo.
const WALL_NORMALS = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0] };
export function wallCutaway(side, dx, dz) {
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return 1;
  const [nx, nz] = WALL_NORMALS[side];
  return (nx * dx + nz * dz) / len < -0.35 ? 0 : 1;
}

// Menor galpão que ainda contém tudo o que foi posicionado (com folga para a estante e o contorno).
export function minHallFor(layout) {
  let x = 0,
    z = 0;
  layout.kanbans.forEach((k) => {
    x = Math.max(x, Math.abs(k.x) + 3);
    z = Math.max(z, Math.abs(k.z) + 3);
  });
  [...layout.areas, ...layout.paths].forEach((shape) =>
    shape.points.forEach((p) => {
      x = Math.max(x, Math.abs(p.x) + 1);
      z = Math.max(z, Math.abs(p.z) + 1);
    }),
  );
  return {
    width: clamp(even(2 * x), HALL_LIMITS.width),
    depth: clamp(even(2 * z), HALL_LIMITS.depth),
  };
}
