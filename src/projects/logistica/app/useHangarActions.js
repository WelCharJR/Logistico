import { emptySlots } from "../domain/hangar/layout.js";
import { hallBounds, sanitizeHall } from "../domain/hangar/hallSize.js";
import { demoStock } from "../domain/stock/stock.js";
import { demoHangar } from "../domain/demo/demoContents.js";
import { demoAreas } from "../domain/demo/demoAreas.js";

// Ações sobre kanbans, caixas e itens, backup e conteúdo de exemplo.
export function useHangarActions({
  layout,
  setLayout,
  setNotice,
  viewOnly,
  setSelected,
  inspectedKanban,
  setInspectedKanban,
  selectedSlotId,
  setSelectedSlotId,
  setFocusedSlotId,
  setInventoryOpen,
  focusRef,
  viewRef,
  resetView,
}) {
  const addKanban = () => {
    if (viewOnly) return;
    const enteredName = window.prompt("Nome do kanban (deixe vazio para usar o nome genérico):", "");
    if (enteredName === null) return;
    const name = enteredName.trim() || "Novo kanban";
    const id = "K-" + String(Date.now()).slice(-4);
    setLayout((p) => ({
      ...p,
      kanbans: [...p.kanbans, { id, name, x: 0, z: 0, rotation: 0, slots: emptySlots() }],
    }));
    setSelected(id);
    setNotice("Kanban adicionado. Arraste-o para o local desejado.");
  };
  const rotateKanban = (id, delta) => {
    if (viewOnly) return;
    setLayout((p) => ({ ...p, kanbans: p.kanbans.map((k) => k.id === id ? { ...k, rotation: ((k.rotation || 0) + delta + 360) % 360 } : k) }));
  };
  const exportBackup = () => {
    const backup = { format: "hangar-logistica", version: 1, exportedAt: new Date().toISOString(), layout };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "backup-hangar-" + new Date().toISOString().slice(0, 10) + ".json";
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Backup do hangar exportado.");
  };
  const importBackup = async (file) => {
    if (viewOnly) return;
    try {
      const backup = JSON.parse(await file.text());
      const data = backup?.format === "hangar-logistica" && backup?.version === 1 ? backup.layout : null;
      const valid = data && Array.isArray(data.kanbans) && Array.isArray(data.areas) && Array.isArray(data.paths)
        && data.kanbans.every((k) => typeof k.id === "string" && typeof k.name === "string" && Number.isFinite(k.x) && Number.isFinite(k.z) && Array.isArray(k.slots) && k.slots.length === 60);
      if (!valid) throw new Error("Arquivo inválido");
      viewRef.current = { reset: true };
      setLayout({ ...data, hall: sanitizeHall(data.hall), kanbans: data.kanbans.map((k) => ({ ...k, rotation: Number(k.rotation) || 0 })) });
      setSelected(null);
      setInspectedKanban(null);
      setNotice("Backup restaurado. Os dados foram salvos neste navegador.");
    } catch {
      setNotice("Não foi possível restaurar o arquivo. Escolha um backup JSON do hangar.");
    }
  };
  const openKanban = (id, slotId = null) => {
    const k = layout.kanbans.find((item) => item.id === id);
    if (!k) return;
    setSelected(id);
    setInspectedKanban(id);
    setSelectedSlotId(slotId || k.slots?.find((s) => s.code)?.id || k.slots?.[0]?.id || null);
    setFocusedSlotId(slotId);
    focusRef.current(k.x, k.z, 9, (k.rotation || 0) * Math.PI / 180);
  };
  const updateSlot = (field, value) => {
    if (viewOnly) return;
    setLayout((p) => ({
      ...p,
      kanbans: p.kanbans.map((k) =>
        k.id !== inspectedKanban
          ? k
          : {
              ...k,
              slots: k.slots.map((slot) =>
                slot.id !== selectedSlotId
                  ? slot
                  : {
                      ...slot,
                      // "check": só registra a conferência. qty/min/capacity são números;
                      // mudar a quantidade também conta como conferência (alguém olhou a caixa).
                      ...(field === "check"
                        ? { checkedAt: new Date().toISOString() }
                        : field === "qty"
                          ? { qty: Math.max(0, Number(value) || 0), checkedAt: new Date().toISOString() }
                          : field === "min" || field === "capacity"
                            ? { [field]: value === "" ? undefined : Math.max(field === "capacity" ? 1 : 0, Number(value) || 0) }
                            : { [field]: value }),
                      // caixa nova (sem código ainda) começa cheia; uma que acabou continua em 0
                      ...((field === "code" || field === "name") && value && !slot.code
                        ? { qty: 10, checkedAt: new Date().toISOString() }
                        : {}),
                    },
              ),
            },
      ),
    }));
  };
  const addItem = (item) => {
    if (viewOnly) return;
    const kanban = layout.kanbans.find((k) => k.id === item.kanbanId);
    const slot = kanban?.slots.find((s) => item.slotId ? s.id === item.slotId && !s.code : !s.code);
    if (!slot) { setNotice("Kanban sem caixas livres."); return; }
    setLayout((p) => ({ ...p, kanbans: p.kanbans.map((k) => k.id !== kanban.id ? k : { ...k, slots: k.slots.map((s) => s.id !== slot.id ? s : { ...s, code: item.code, name: item.name, qty: item.qty, unit: item.unit, checkedAt: new Date().toISOString() }) }) }));
    setNotice(item.code + " adicionado em " + kanban.id + " · " + slot.id);
  };
  const renameKanban = (id, name) => {
    if (viewOnly) return;
    setLayout((p) => ({ ...p, kanbans: p.kanbans.map((k) => k.id === id ? { ...k, name } : k) }));
  };
  const removeItem = (kanbanId, slotId) => {
    if (viewOnly) return;
    setLayout((p) => ({ ...p, kanbans: p.kanbans.map((k) => k.id !== kanbanId ? k : { ...k, slots: k.slots.map((s) => s.id !== slotId ? s : { ...s, code: "", name: "", qty: 0, unit: "un" }) }) }));
  };
  const closeKanban = () => {
    setInspectedKanban(null);
    setFocusedSlotId(null);
    resetView();
  };
  // Conteúdo de exemplo (botões da gaveta de materiais).
  const addDemoAreas = () => {
    const examples = demoAreas(hallBounds(layout.hall)).filter((a) => !layout.areas.some((b) => b.id === a.id));
    if (!examples.length) return setNotice("As estações de exemplo já estão no hangar.");
    setLayout((p) => ({ ...p, areas: [...p.areas, ...examples] }));
    setInventoryOpen(false);
    setSelected(examples[0].id);
    setNotice("Estações de exemplo criadas: fuselagem do KC-390 e montagem final do Super Tucano.");
  };
  const applyDemoContents = () => {
    setLayout((p) => ({ ...p, kanbans: demoHangar(p.kanbans) }));
    setSelected(null);
    setSelectedSlotId(null);
    setNotice("Conteúdo de exemplo aplicado em " + layout.kanbans.length + " kanbans. Busque MS21042 para ver os avisos.");
  };
  const applyDemoStock = () => {
    setLayout((p) => ({ ...p, kanbans: demoStock(p.kanbans) }));
    setNotice("Estoque de exemplo aplicado: caixas cheias, acabando, vazias e sem conferência.");
  };

  return {
    addKanban,
    rotateKanban,
    renameKanban,
    openKanban,
    closeKanban,
    updateSlot,
    addItem,
    removeItem,
    exportBackup,
    importBackup,
    addDemoAreas,
    applyDemoContents,
    applyDemoStock,
  };
}
