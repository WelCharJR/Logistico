// Áreas e caminhos por partes (montagem escondida do hangar): limites liberados a cada tarefa e o
// corte que a sincronização usa enquanto isso. Sem Three.js, para testar no Node.

// Limites das tarefas: 1, 2, ..., n−1 e, por último, sempre Infinity (também com 0 itens: o que
// for desenhado depois tem de aparecer).
export const drawnLimits = (count) => [...Array.from({ length: Math.max(0, count - 1) }, (_, i) => i + 1), Infinity];

// O que a sincronização vê com o limite atual: as áreas primeiro, depois os caminhos.
export const sliceDrawn = (areas, paths, limit) => [areas.slice(0, limit), paths.slice(0, Math.max(0, limit - areas.length))];
