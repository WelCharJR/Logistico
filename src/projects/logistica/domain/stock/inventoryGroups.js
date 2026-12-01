// Estoque agrupado por material: uma linha por código, com o total e as caixas onde ele está.
// O código não diferencia maiúsculas; o filtro procura no código e na descrição.
export function groupInventory(kanbans, filter = "") {
  const q = filter.trim().toUpperCase();
  const groups = new Map();
  for (const kanban of kanbans) {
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
      g.boxes.push({ kanban, slot });
      g.kanbans.add(kanban.id);
    }
  }
  return [...groups.values()].map((g) => ({ ...g, kanbans: [...g.kanbans] })).sort((a, b) => a.code.localeCompare(b.code));
}
