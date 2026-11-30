// Desfazer/refazer do layout. Mudanças seguidas em menos de COALESCE_MS (digitar um nome, arrastar
// o controle de progresso) viram um passo só; o histórico guarda até LIMIT passos.
export const HISTORY = { coalesceMs: 700, limit: 60 };

export const emptyHistory = () => ({ past: [], future: [], lastAt: -Infinity });

// prev: layout antes da mudança.
export function record(h, prev, now) {
  if (now - h.lastAt < HISTORY.coalesceMs && h.past.length) return { ...h, future: [], lastAt: now };
  return { past: [...h.past, prev].slice(-HISTORY.limit), future: [], lastAt: now };
}

export function undo(h, present) {
  if (!h.past.length) return null;
  return { history: { past: h.past.slice(0, -1), future: [present, ...h.future], lastAt: -Infinity }, layout: h.past[h.past.length - 1] };
}

export function redo(h, present) {
  if (!h.future.length) return null;
  return { history: { past: [...h.past, present], future: h.future.slice(1), lastAt: -Infinity }, layout: h.future[0] };
}
