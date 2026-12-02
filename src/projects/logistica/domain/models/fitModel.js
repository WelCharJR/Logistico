// Encaixe de um modelo 3D nas medidas reais (função pura, sobre números).
// box = { min: [x, y, z], max: [x, y, z] } é a caixa envolvente do modelo; target = { length, width,
// height } em metros (comprimento no x, largura no z, altura no y). rotationYDeg gira o modelo antes
// do encaixe, pela convenção de site.js (THREE rotation.y): x' = x·cos + z·sin ; z' = −x·sin + z·cos.
// Devolve { scale, rotationY (rad), position } na ordem do Three (escala, giro, translação), com o
// modelo centrado em x/z, assentado em y = 0 e no maior tamanho que cabe sem deformar; ou null.
const MIN_SCALE = 1e-4;
const MAX_SCALE = 1e4;

export const TRIANGLE_BUDGET = { building: 50000, aircraft: 300000, unit: 20000 };

export const overBudget = (category, triangles) => triangles > (TRIANGLE_BUDGET[category] ?? Infinity);

const finite = (list) => list.every(Number.isFinite);

export function fitModel(box, target, rotationYDeg = 0) {
  const min = box?.min ?? [];
  const max = box?.max ?? [];
  const { length, width, height } = target ?? {};
  if (min.length !== 3 || max.length !== 3) return null;
  if (!finite([...min, ...max, length, width, height, rotationYDeg])) return null;
  if (min.some((v, i) => v > max[i])) return null;

  const r = (rotationYDeg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const x of [min[0], max[0]])
    for (const z of [min[2], max[2]]) {
      const rx = x * c + z * s;
      const rz = -x * s + z * c;
      x0 = Math.min(x0, rx);
      x1 = Math.max(x1, rx);
      z0 = Math.min(z0, rz);
      z1 = Math.max(z1, rz);
    }
  const sizes = [
    [x1 - x0, length],
    [max[1] - min[1], height],
    [z1 - z0, width],
  ];
  // um eixo achatado (tamanho 0) não limita a escala
  const scale = Math.min(...sizes.filter(([size]) => size > 0).map(([size, want]) => want / size));
  if (!(scale >= MIN_SCALE && scale <= MAX_SCALE)) return null;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  return { scale, rotationY: r, position: [-cx * scale, -min[1] * scale, -cz * scale] };
}
