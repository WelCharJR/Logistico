// Kanbans de exemplo para um hangar da planta: uma grade junto da parede do fundo (−z), com as caixas
// preenchidas pelo gerador de exemplo (demoHangar: materiais e situações de estoque).
//
//   exampleKanbans(hall, { names, count }, now) -> kanbans K-01…, no máximo 40
//
// Passo de 8 m em x e 6 m em z; colunas centradas no salão, deixando 12 m livres de cada lado.
// Nomes ciclando `names`, com número: "Fixadores fuselagem 1", "Elétrica 1", "Fixadores fuselagem 2"…
import { demoHangar } from "./demoContents.js";

export const EXAMPLE_LIMIT = 40;
const STEP_X = 8;
const STEP_Z = 6;
const MARGIN_X = 24; // 12 m livres em cada lado
const BACK_OFFSET = 10; // primeira fileira a 10 m da parede do fundo

export function exampleKanbans(hall, { names = ["Kanban"], count = 0 } = {}, now = Date.now()) {
  const n = Math.max(0, Math.min(EXAMPLE_LIMIT, Math.floor(Number(count) || 0)));
  if (!n) return [];
  const list = names.length ? names : ["Kanban"];
  const cols = Math.max(1, Math.floor((hall.width - MARGIN_X) / STEP_X));
  const kanbans = Array.from({ length: n }, (_, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    return {
      id: `K-${String(i + 1).padStart(2, "0")}`,
      name: `${list[i % list.length]} ${Math.floor(i / list.length) + 1}`,
      x: (col - (cols - 1) / 2) * STEP_X,
      z: -hall.depth / 2 + BACK_OFFSET + row * STEP_Z,
      rotation: 0,
    };
  });
  // caixa "nunca conferida" vem com checkedAt: undefined; sem a chave, a fábrica volta igual do JSON
  return demoHangar(kanbans, now).map((k) => ({ ...k, slots: k.slots.map(({ checkedAt, ...slot }) => (checkedAt === undefined ? slot : { ...slot, checkedAt })) }));
}
