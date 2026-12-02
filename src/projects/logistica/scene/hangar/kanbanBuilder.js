import { buildKanban } from "./buildKanban.js";

// Montagem por partes: a cada quadro, só o que couber no orçamento (8 ms). Primeiro as tarefas
// (add: pátio em volta, áreas e caminhos...), depois as estantes. As estantes que ainda não foram
// montadas não existem na cena (nem em kanbanMeshes, então o clique só considera as já montadas).
// Cada uma é montada com os dados mais recentes do layout (getKanbans()). Sempre faz pelo menos
// uma coisa por quadro (uma estante grande pode passar do orçamento). opts.build/now: para os testes.
export const BUILD_BUDGET_MS = 8;

export function createKanbanBuilder(stage, ids, getKanbans, { build = buildKanban, now = () => performance.now() } = {}) {
  const { scene, kanbanMeshes, racks, slotGroups } = stage;
  const tasks = [];
  const queue = [...ids];
  let avg = 0; // custo médio de uma estante: não começa outra que estouraria o orçamento
  // números para medir (window.__hangar.build() em desenvolvimento)
  const stats = { frames: 0, maxMs: 0, lastMs: 0, built: 0, total: queue.length };
  const pending = () => tasks.length + queue.length;
  // onBuilt(grupo): preparo extra de cada estante nova, dentro do mesmo orçamento.
  const step = (budget = BUILD_BUDGET_MS, onBuilt = null) => {
    if (!pending()) return true;
    const t0 = now();
    let byId = null;
    let n = 0;
    while (pending() && (n === 0 || now() - t0 + (tasks.length ? 0 : avg) <= budget)) {
      n++;
      if (tasks.length) {
        tasks.shift()();
        continue;
      }
      byId ??= new Map(getKanbans().map((k) => [k.id, k]));
      const k = byId.get(queue.shift());
      if (!k || kanbanMeshes.has(k.id)) continue;
      const s = now();
      const group = build(k);
      group.traverse((o) => {
        if (o.userData.slotId) slotGroups.push(o);
      });
      scene.add(group);
      kanbanMeshes.set(k.id, group);
      racks.push(group);
      onBuilt?.(group);
      const ms = now() - s;
      avg = avg ? avg * 0.7 + ms * 0.3 : ms;
      stats.built++;
    }
    stats.lastMs = now() - t0;
    stats.maxMs = Math.max(stats.maxMs, stats.lastMs);
    stats.frames++;
    return !pending();
  };
  return {
    step,
    stats,
    done: () => !pending(),
    tasksDone: () => !tasks.length,
    add: (task) => tasks.push(task),
    // Estante pedida pela busca ainda na fila: passa na frente das outras (false = não está na fila).
    prioritize(id) {
      const i = queue.indexOf(id);
      if (i > 0) queue.unshift(...queue.splice(i, 1));
      return i >= 0;
    },
  };
}
