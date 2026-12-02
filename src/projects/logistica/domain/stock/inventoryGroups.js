// Estoque agrupado por material: uma linha por código, com o total e as caixas onde ele está.
// O código não diferencia maiúsculas; o filtro procura no código e na descrição.
// source: lista de kanbans (um hangar) ou a fábrica inteira; com a fábrica, cada caixa traz o
// buildingId e os kanbans do grupo viram "H-02 K-01" (o mesmo K-01 existe em vários hangares).
export function groupInventory(source, filter = "") {
  const q = filter.trim().toUpperCase();
  const groups = new Map();
  const shelves = Array.isArray(source)
    ? source.map((kanban) => ({ kanban }))
    : (source?.buildings || []).flatMap((b) => (b.content?.kanbans || []).map((kanban) => ({ kanban, buildingId: b.id, buildingName: b.name || "" })));
  for (const { kanban, buildingId, buildingName } of shelves) {
    for (const slot of kanban.slots) {
      if (!slot.code) continue;
      const key = slot.code.trim().toUpperCase();
      if (q && !key.includes(q) && !(slot.name || "").toUpperCase().includes(q)) continue;
      let g = groups.get(key);
      if (!g) {
        g = { code: key, name: "", unit: slot.unit || "un", qty: 0, boxes: [], kanbans: new Set(), mixedUnits: false };
        groups.set(key, g);
      }
      if (!g.name && slot.name) g.name = slot.name;
      if ((slot.unit || "un") !== g.unit) g.mixedUnits = true;
      g.qty += Number(slot.qty) || 0;
      g.boxes.push(buildingId ? { kanban, slot, buildingId, buildingName } : { kanban, slot });
      g.kanbans.add(buildingId ? buildingId + " " + kanban.id : kanban.id);
    }
  }
  return [...groups.values()].map((g) => ({ ...g, kanbans: [...g.kanbans] })).sort((a, b) => a.code.localeCompare(b.code));
}

// Caixas de um material separadas por hangar (gaveta com a fábrica): o hangar ativo primeiro, depois
// pelo código. [{ buildingId, buildingName, boxes, qty }]. Caixas sem hangar ficam num grupo só.
export function boxesByHangar(boxes, activeId = null) {
  const byId = new Map();
  for (const box of boxes) {
    const id = box.buildingId ?? null;
    if (!byId.has(id)) byId.set(id, { buildingId: id, buildingName: box.buildingName || "", boxes: [], qty: 0 });
    const h = byId.get(id);
    h.boxes.push(box);
    h.qty += Number(box.slot.qty) || 0;
  }
  return [...byId.values()].sort((a, b) => (b.buildingId === activeId) - (a.buildingId === activeId) || String(a.buildingId).localeCompare(String(b.buildingId)));
}
