import { useEffect, useRef, useState } from "react";
import { COLS, ROWS } from "../domain/constants.js";
import { loadMemory, pushRecent, saveMemory, toggleFav as toggleFavCode } from "../domain/search/searchMemory.js";
import { groupResults, slotStatus } from "../domain/stock/stock.js";

// Busca de material: resultados, código escolhido, raio-X da cena, recentes e favoritos.
export function useMaterialSearch({ layout, setSelected, setSelectedSlotId, setFocusedSlotId, setNotice, focusRef, openSlotRef }) {
  const [query, setQuery] = useState("");
  // Material escolhido na lista da busca: a busca passa a ser exata (só esse código), e não as
  // sugestões parecidas que apareciam enquanto digitava.
  const [pickedCode, setPickedCode] = useState(null);
  const changeQuery = (value) => {
    setQuery(value);
    setPickedCode(null);
  };
  const term = query.trim().toLocaleLowerCase();
  const exact = pickedCode && query.trim().toUpperCase() === pickedCode.toUpperCase();
  const searchResults = term
    ? layout.kanbans.flatMap((k) =>
        (k.slots || [])
          .filter((s) => s.code && (exact ? s.code.toUpperCase() === pickedCode.toUpperCase() : (s.code + " " + s.name).toLocaleLowerCase().includes(term)))
          .map((s) => ({ kanban: k, slot: s })),
      )
    : [];
  // Busca agrupada por kanban, com a situação do estoque (cheio, acabando, acabou, sem informação).
  const searchGroups = groupResults(searchResults);
  // Raio-X da busca: kanbans e caixas com o material (a cena deixa o resto translúcido).
  const xrayKey = searchResults.map((r) => r.kanban.id + "|" + r.slot.id + ":" + slotStatus(r.slot).status).sort().join(",");
  const xrayRef = useRef(null);
  if ((xrayRef.current?.key || "") !== xrayKey)
    xrayRef.current = xrayKey
      ? { key: xrayKey, kanbans: new Set(searchResults.map((r) => r.kanban.id)), slots: new Map(searchResults.map((r) => [r.kanban.id + "|" + r.slot.id, slotStatus(r.slot).status])) }
      : null;
  // Buscas recentes e favoritos (no navegador).
  const [searchMemory, setSearchMemory] = useState(loadMemory);
  useEffect(() => saveMemory(searchMemory), [searchMemory]);
  const toggleFav = (code) => setSearchMemory((m) => ({ ...m, favs: toggleFavCode(m.favs, code) }));

  const pickResult = (kanban, slot) => {
    document.activeElement?.blur?.();
    if (query.trim()) setSearchMemory((m) => ({ ...m, recent: pushRecent(m.recent, slot.code || query) }));
    // a busca fica só com o material escolhido (raio-X e pinos param de marcar os parecidos)
    if (slot.code) {
      setQuery(slot.code);
      setPickedCode(slot.code);
    }
    // Voa até a estante e abre a caixa no 3D; a janela do kanban fica no botão "Ampliar e ver caixas".
    setSelected(kanban.id);
    setSelectedSlotId(slot.id);
    setFocusedSlotId(slot.id);
    openSlotRef.current = { kanbanId: kanban.id, slotId: slot.id };
    // Mira na prateleira da caixa e chega perto, olhando de cima para dentro dela.
    const row = Math.max(0, ROWS.indexOf(slot.id.split("-")[0]));
    const shelfY = 0.51 + (ROWS.length - 1 - row) * 0.52;
    // Centraliza na coluna da caixa (a estante tem 5,4 m de largura).
    const rotation = (kanban.rotation || 0) * Math.PI / 180;
    const column = Number(slot.id.split("-")[1]) || 1;
    const offset = (column - 1 - (COLS - 1) / 2) * 0.5;
    focusRef.current(kanban.x + offset * Math.cos(rotation), kanban.z - offset * Math.sin(rotation), 5.5, rotation, shelfY);
    setNotice(slot.code + " · " + kanban.id + " · caixa " + slot.id);
  };
  // Seleciona pela lista e leva a câmera até o item.
  const pickFromList = (id) => {
    setSelected(id);
    const kanban = layout.kanbans.find((k) => k.id === id);
    const shape = layout.areas.find((a) => a.id === id) || layout.paths.find((p) => p.id === id);
    if (kanban) {
      setSelectedSlotId(kanban.slots.find((s) => s.code)?.id || null);
      focusRef.current(kanban.x, kanban.z, 24, 0.63);
      setNotice(kanban.name + " · dois cliques na estante para aproximar");
    } else if (shape?.points.length) {
      const cx = shape.points.reduce((sum, p) => sum + p.x, 0) / shape.points.length;
      const cz = shape.points.reduce((sum, p) => sum + p.z, 0) / shape.points.length;
      focusRef.current(cx, cz, 30, 0.63);
    }
  };

  return { query, changeQuery, pickedCode, searchResults, searchGroups, xrayRef, searchMemory, toggleFav, pickResult, pickFromList };
}
