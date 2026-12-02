import { useEffect, useRef, useState } from "react";
import { draftAdd, draftReady, draftUndo, emptyDraft } from "../domain/factory/roadDraft.js";
import { ROAD } from "../domain/factory/surfaces.js";

export const ROAD_NOTICES = {
  short: "A rua precisa de pelo menos 2 pontos.",
  ring: "O anel precisa de pelo menos 3 pontos.",
};

const typing = (el) =>
  el instanceof HTMLElement && (el.isContentEditable || /TEXTAREA|SELECT/.test(el.tagName) || (el.tagName === "INPUT" && !/^(range|checkbox|radio|button)$/.test(el.type)));

// Ferramenta de rua do pátio: um modo com rascunho (domain/factory/roadDraft.js). draft é null com
// o modo desligado. finish entrega o rascunho pronto a onFinish (que grava a rua inteira num passo
// do histórico e devolve algo verdadeiro se gravou); rascunho que não está pronto só mostra o aviso.
// Com o modo ligado, a janela trata Enter (conclui), Esc (cancela) e Ctrl+Z (tira o último ponto),
// na captura e sem deixar o evento seguir: Esc não fecha outras coisas e o desfazer do pátio não roda;
// Ctrl+Y e Ctrl+Shift+Z (refazer do pátio) são engolidos enquanto o rascunho existe.
export function useRoadTool({ onFinish, setNotice = () => {} }) {
  const [draft, setDraftState] = useState(null);
  const ref = useRef(null); // o rascunho mais novo, mesmo entre eventos antes de o React redesenhar
  const set = (d) => {
    ref.current = d;
    setDraftState(d);
  };
  const edit = (fn) => ref.current && set(fn(ref.current));

  const start = () => set(emptyDraft());
  const cancel = () => set(null);
  const add = (pt) => edit((d) => draftAdd(d, pt));
  const undo = () => edit(draftUndo);
  const setWidth = (w) => edit((d) => ({ ...d, width: Math.min(ROAD.max, Math.max(ROAD.min, Number(w) || ROAD.width)) }));
  const setClosed = (b) => edit((d) => ({ ...d, closed: b === true }));
  const finish = () => {
    const d = ref.current;
    if (!d) return;
    if (!draftReady(d)) {
      setNotice(d.closed ? ROAD_NOTICES.ring : ROAD_NOTICES.short);
      return;
    }
    if (onFinish(d)) set(null);
  };

  const api = { active: !!draft, draft, start, add, undo, finish, cancel, setWidth, setClosed };
  const apiRef = useRef(api);
  apiRef.current = api;

  const active = !!draft;
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => {
      if (typing(e.target)) return;
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const undoKey = mod && k === "z" && !e.shiftKey;
      const redoKey = mod && (k === "y" || (k === "z" && e.shiftKey)); // refazer do pátio fica bloqueado no rascunho
      if (e.key !== "Enter" && e.key !== "Escape" && !undoKey && !redoKey) return;
      if (e.key === "Enter" && e.target instanceof HTMLButtonElement) return; // Enter num botão é o clique dele
      e.preventDefault();
      e.stopPropagation();
      if (redoKey) return;
      if (e.key === "Enter") apiRef.current.finish();
      else if (e.key === "Escape") apiRef.current.cancel();
      else apiRef.current.undo();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active]);

  return api;
}
