import { useMemo, useRef, useState } from "react";
import { ChevronRight, Download, FlaskConical, LayoutGrid, Package, Plane, Search, Upload, X } from "lucide-react";
import { boxesByHangar, groupInventory } from "../../domain/stock/inventoryGroups.js";

// Gaveta "Materiais": cadastro de itens, backup e estoque agrupado por material (as caixas de cada
// material só aparecem ao abrir o grupo). Com a fábrica (factory), o estoque é o de todos os hangares
// e as caixas de cada material ficam numa linha por hangar (só a do hangar ativo começa aberta);
// só as caixas do hangar ativo (activeId) podem ser removidas daqui.
// onOpenKanban(kanbanId, slotId, buildingId).
export default function InventoryDrawer({ layout, factory = null, activeId = null, viewOnly, onClose, onAddItem, onRemoveItem, onExportBackup, onImportBackup, onDemoStock, onDemoContents, onDemoAreas, onOpenKanban }) {
  // Botões de exemplo pedem um segundo clique: "stock" | "contents" | null
  const [confirmDemo, setConfirmDemo] = useState(null);
  // Linhas saindo: encolhem (200 ms) e só então o item é removido, para a lista não pular.
  const [leaving, setLeaving] = useState(() => new Set());
  const pending = useRef(new Map()); // chave -> timer de garantia
  const finishRemove = (kanbanId, slotId) => {
    const key = kanbanId + slotId;
    if (!pending.current.has(key)) return; // já removido (as duas transições terminam)
    clearTimeout(pending.current.get(key));
    pending.current.delete(key);
    onRemoveItem(kanbanId, slotId);
    setLeaving((s) => {
      const next = new Set(s);
      next.delete(key);
      return next;
    });
  };
  const startRemove = (kanbanId, slotId) => {
    const key = kanbanId + slotId;
    if (pending.current.has(key)) return;
    pending.current.set(key, setTimeout(() => finishRemove(kanbanId, slotId), 400)); // garantia se o transitionend não vier
    setLeaving((s) => new Set(s).add(key));
  };
  const demoButton = (kind, Icon, label, title, action) => (
    <button
      type="button"
      className={"log-btn " + (confirmDemo === kind ? "danger" : "ghost")}
      onClick={() => {
        if (confirmDemo !== kind) return setConfirmDemo(kind);
        setConfirmDemo(null);
        action();
      }}
      onBlur={() => setConfirmDemo(null)}
      title={title}
    >
      <Icon size={15} /> {confirmDemo === kind ? "Clique de novo para aplicar" : label}
    </button>
  );
  const [kanbanId, setKanbanId] = useState(layout.kanbans[0]?.id || "");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [qty, setQty] = useState("10");
  const [unit, setUnit] = useState("un");
  const [slotChoice, setSlotChoice] = useState("next");
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState(() => new Set());
  // hangares abertos dentro de um material ("código|H-02" → bool); sem escolha, só o ativo abre
  const [hangarOpen, setHangarOpen] = useState(() => new Map());
  const source = factory || layout.kanbans;
  const groups = useMemo(() => groupInventory(source, filter), [source, filter]);
  const boxCount = groups.reduce((n, g) => n + g.boxes.length, 0);
  const toggleGroup = (code) =>
    setExpanded((s) => {
      const next = new Set(s);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  const where = (ids) => (ids.length > 3 ? ids.slice(0, 3).join(", ") + " +" + (ids.length - 3) : ids.join(", "));
  // com a fábrica, os kanbans vêm como "H-02 K-01": em vários hangares, conta os hangares
  const whereOf = (g) => {
    const hangars = new Set(g.boxes.map((b) => b.buildingId).filter(Boolean));
    return hangars.size > 1 ? hangars.size + " hangares" : where(g.kanbans);
  };
  const submitItem = (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    onAddItem({
      kanbanId,
      slotId: slotChoice === "next" ? null : slotChoice,
      code: code.trim(),
      name: name.trim(),
      qty: Math.max(0, Number(qty) || 0),
      unit: unit.trim() || "un",
    });
    setCode("");
    setName("");
    setSlotChoice("next");
  };

  // Uma caixa: abre no kanban (ou entra no hangar dela); só as do hangar ativo podem ser removidas.
  const boxRow = ({ kanban, slot, buildingId = activeId }) => {
    const here = buildingId === activeId;
    const gone = here && leaving.has(kanban.id + slot.id);
    return (
      <div
        key={buildingId + kanban.id + slot.id}
        className="log-inv-row"
        data-leaving={gone || undefined}
        onTransitionEnd={(e) => e.target === e.currentTarget && gone && finishRemove(kanban.id, slot.id)}
      >
        <div className="log-inv-cols">
          <button className="log-inv-main" onClick={() => onOpenKanban(kanban.id, slot.id, buildingId)} title={here ? "Abrir a caixa no kanban" : "Entrar no " + buildingId + " e ir até a caixa"}>
            {buildingId && <span className="log-code">{buildingId}</span>} <span className="log-code">{kanban.id}</span> <span>Caixa {slot.id}</span>
          </button>
          <em>
            {slot.qty} {slot.unit}
          </em>
          {!viewOnly && here && (
            <button className="log-inv-remove" aria-label={"Remover " + slot.code + " de " + kanban.id + " " + slot.id} onClick={() => startRemove(kanban.id, slot.id)} disabled={leaving.has(kanban.id + slot.id)}>
              <X size={14} />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="log-drawer-backdrop" onClick={onClose}>
      <aside className="log-drawer" onClick={(e) => e.stopPropagation()} aria-label="Materiais">
        <header>
          <div>
            <span className="log-eyebrow">{viewOnly ? "Somente leitura" : "Gerenciar"}</span>
            <h3>Materiais</h3>
          </div>
          <button className="log-close" onClick={onClose} aria-label="Fechar">
            <X size={16} />
          </button>
        </header>

        {!viewOnly && (
          <form className="log-form" onSubmit={submitItem}>
            <label>
              Kanban
              <select
                value={kanbanId}
                onChange={(e) => {
                  setKanbanId(e.target.value);
                  setSlotChoice("next");
                }}
              >
                {layout.kanbans.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.id} · {k.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Caixa
              <select value={slotChoice} onChange={(e) => setSlotChoice(e.target.value)}>
                <option value="next">Próxima caixa livre</option>
                {layout.kanbans
                  .find((k) => k.id === kanbanId)
                  ?.slots.filter((s) => !s.code)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id}
                    </option>
                  ))}
              </select>
            </label>
            <label className="span">
              Código
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ex.: NAS1097" required />
            </label>
            <label className="span">
              Descrição
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Rebite escareado" />
            </label>
            <label>
              Quantidade
              <input type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} />
            </label>
            <label>
              Unidade
              <input value={unit} onChange={(e) => setUnit(e.target.value)} />
            </label>
            <button type="submit" className="log-btn primary wide span">
              <Package size={15} /> Adicionar material
            </button>
          </form>
        )}

        <div className="log-backup">
          <button type="button" className="log-btn ghost" onClick={onExportBackup}>
            <Download size={15} /> Exportar backup
          </button>
          {!viewOnly && (
            <label className="log-btn ghost">
              <Upload size={15} /> Restaurar backup
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportBackup(file);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          {!viewOnly &&
            onDemoContents &&
            demoButton(
              "contents",
              LayoutGrid,
              "Simular conteúdo dos kanbans",
              "Troca o conteúdo de todas as caixas por materiais de exemplo (rebites, porcas, parafusos, brocas…)",
              onDemoContents,
            )}
          {!viewOnly && onDemoAreas && (
            <button type="button" className="log-btn ghost" onClick={onDemoAreas} title="Acrescenta uma estação de fuselagem do KC-390 e uma de montagem final do Super Tucano">
              <Plane size={15} /> Criar estações de exemplo
            </button>
          )}
          {!viewOnly &&
            onDemoStock &&
            demoButton(
              "stock",
              FlaskConical,
              "Simular estoque de exemplo",
              "Muda quantidades e datas de conferência para mostrar todas as situações de estoque",
              onDemoStock,
            )}
        </div>

        <div className="log-inv-top">
          <span className="log-eyebrow">
            Estoque · {groups.length} {groups.length === 1 ? "material" : "materiais"} em {boxCount} {boxCount === 1 ? "caixa" : "caixas"}
          </span>
          <label className="log-inv-filter">
            <Search size={14} aria-hidden="true" />
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar" aria-label="Filtrar materiais" />
          </label>
        </div>
        <div className="log-inventory">
          {groups.length ? (
            groups.map((g) => {
              const open = expanded.has(g.code) || (filter.trim() && groups.length === 1);
              return (
                <div className={"log-inv-group" + (open ? " open" : "")} key={g.code}>
                  <button className="log-inv-head" aria-expanded={!!open} onClick={() => toggleGroup(g.code)}>
                    <ChevronRight size={15} className="log-inv-chev" aria-hidden="true" />
                    <span>
                      <b>{g.code}</b>
                      <small>
                        {g.name || "Sem descrição"} · {g.boxes.length} {g.boxes.length === 1 ? "caixa" : "caixas"} em {whereOf(g)}
                      </small>
                    </span>
                    <em>{g.mixedUnits ? "várias unid." : g.qty + " " + g.unit}</em>
                  </button>
                  {open &&
                    boxesByHangar(g.boxes, activeId).map((h) => {
                      if (h.buildingId === null) return <div key="all" className="log-inv-boxes">{h.boxes.map(boxRow)}</div>;
                      const key = g.code + "|" + h.buildingId;
                      const shown = hangarOpen.get(key) ?? h.buildingId === activeId;
                      return (
                        <div key={key} className={"log-inv-hangar" + (shown ? " open" : "")}>
                          <button className="log-inv-hangar-head" aria-expanded={shown} onClick={() => setHangarOpen((m) => new Map(m).set(key, !shown))}>
                            <ChevronRight size={13} className="log-inv-chev" aria-hidden="true" />
                            <span className="log-code">{h.buildingId}</span>
                            <span className="log-inv-hangar-name">{h.buildingName || "Sem nome"}</span>
                            <small>
                              {h.boxes.length} {h.boxes.length === 1 ? "caixa" : "caixas"}
                            </small>
                            <em>{g.mixedUnits ? "" : h.qty + " " + g.unit}</em>
                          </button>
                          {shown && <div className="log-inv-boxes">{h.boxes.map(boxRow)}</div>}
                        </div>
                      );
                    })}
                </div>
              );
            })
          ) : (
            <p className="log-empty">{filter.trim() ? "Nenhum material com esse filtro." : "Nenhum material cadastrado."}</p>
          )}
        </div>
      </aside>
    </div>
  );
}
