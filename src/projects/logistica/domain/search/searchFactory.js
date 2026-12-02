// Busca de material na fábrica inteira: as mesmas regras da busca do hangar (código ou descrição,
// sem diferenciar maiúsculas; com um código escolhido, só ele), aplicadas a cada prédio.

import { isHangar } from "../factory/buildingTypes.js";

// Caixas de uma lista de kanbans que batem com a busca: [{ kanban, slot }] na ordem das estantes.
export function matchSlots(kanbans, query, exactCode = null) {
  const term = String(query || "").trim().toLocaleLowerCase();
  if (!term) return [];
  const exact = exactCode ? exactCode.toUpperCase() : null;
  return kanbans.flatMap((k) =>
    (k.slots || [])
      .filter((s) => s.code && (exact ? s.code.toUpperCase() === exact : (s.code + " " + (s.name || "")).toLocaleLowerCase().includes(term)))
      .map((s) => ({ kanban: k, slot: s })),
  );
}

// Ordem dos prédios: firstId (o hangar onde você está) primeiro, depois pelo código.
const byHangar = (firstId) => (a, b) => (b.id === firstId) - (a.id === firstId) || a.id.localeCompare(b.id);

// [{ buildingId, buildingName, kanban, slot }]: por hangar e, dentro dele, como a busca do hangar.
export function factoryMatches(factory, query, { exactCode = null, firstId = null } = {}) {
  return [...(factory?.buildings || [])]
    .sort(byHangar(firstId))
    .flatMap((b) => matchSlots(b.content?.kanbans || [], query, exactCode).map((r) => ({ buildingId: b.id, buildingName: b.name || "", ...r })));
}

// Resultado plano (sem os objetos da fábrica).
export function searchFactory(factory, query, options) {
  return factoryMatches(factory, query, options).map(({ buildingId, buildingName, kanban, slot }) => ({
    buildingId,
    buildingName,
    kanbanId: kanban.id,
    slotId: slot.id,
    code: slot.code,
    name: slot.name || "",
    qty: slot.qty,
    unit: slot.unit || "un",
  }));
}

// Código pedido em ?hangar= (como escrito, em maiúsculas) ou "" sem o parâmetro.
export function hangarParam(search) {
  return (new URLSearchParams(search || "").get("hangar") || "").trim().toUpperCase();
}

// A busca da URL sem ?hangar= (os outros parâmetros, como ?data=, ficam): "" se não sobrar nenhum.
export function withoutHangarParam(search) {
  const params = new URLSearchParams(search || "");
  params.delete("hangar");
  const rest = params.toString();
  return rest ? "?" + rest : "";
}

// ?hangar=h-02 → "H-02" se o hangar existir; senão null (um prédio que não é hangar não abre).
export function parseHangarParam(search, factory) {
  const code = hangarParam(search);
  return (code && factory?.buildings?.find((b) => isHangar(b) && b.id.toUpperCase() === code)?.id) || null;
}

// Até `max` resultados para a lista, sem esconder hangares: primeiro o melhor de cada hangar, depois
// o resto na ordem original (o hangar atual, que vem primeiro, completa a lista). Mantém a ordem.
export function spreadByHangar(groups, max = 10) {
  if (groups.length <= max) return groups;
  const chosen = new Set();
  const seen = new Set();
  groups.forEach((g, i) => {
    if (chosen.size < max && !seen.has(g.buildingId)) (seen.add(g.buildingId), chosen.add(i));
  });
  for (let i = 0; i < groups.length && chosen.size < max; i++) chosen.add(i);
  return groups.filter((_, i) => chosen.has(i));
}
