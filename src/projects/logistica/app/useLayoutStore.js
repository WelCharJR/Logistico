import { useEffect, useRef, useState } from "react";
import { KEY } from "../domain/constants.js";
import { loadLayout } from "../domain/hangar/layout.js";
import { emptyHistory, record as recordHistory, redo as redoHistory, undo as undoHistory } from "../domain/history/history.js";

// Layout do hangar: estado, desfazer/refazer e gravação no navegador.
// devData (?data=worst|empty|one|many, só em desenvolvimento) entra no lugar do layout salvo e nunca é gravado.
export function useLayoutStore({ devData, setNotice }) {
  const [layout, setLayout] = useState(() => devData?.layout || loadLayout());

  // ---------- desfazer / refazer ----------
  // Toda mudança do layout entra no histórico (mudanças seguidas e rápidas viram um passo só).
  const historyRef = useRef(emptyHistory());
  const [, bumpHistory] = useState(0);
  const prevLayoutRef = useRef(layout);
  const skipHistoryRef = useRef(false);
  const layoutNowRef = useRef(layout);
  layoutNowRef.current = layout;
  useEffect(() => {
    const prev = prevLayoutRef.current;
    prevLayoutRef.current = layout;
    if (prev === layout) return;
    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      return;
    }
    historyRef.current = recordHistory(historyRef.current, prev, Date.now());
    bumpHistory((n) => n + 1);
  }, [layout]);
  const stepHistory = (direction) => {
    const result = (direction < 0 ? undoHistory : redoHistory)(historyRef.current, layoutNowRef.current);
    if (!result) return setNotice(direction < 0 ? "Nada para desfazer." : "Nada para refazer.");
    historyRef.current = result.history;
    skipHistoryRef.current = true;
    setLayout(result.layout);
    bumpHistory((n) => n + 1);
    setNotice(direction < 0 ? "Desfeito (Ctrl+Y refaz)." : "Refeito.");
  };

  // Salva no navegador com um pequeno atraso: digitando, grava uma vez quando você para, e não a
  // cada letra (com muitos kanbans o layout inteiro pesa para gravar). Fechar a página grava na hora.
  useEffect(() => {
    if (devData) return; // dados de teste nunca sobrescrevem o layout salvo
    const save = () => localStorage.setItem(KEY, JSON.stringify(layout));
    const timer = setTimeout(save, 400);
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [layout]); // eslint-disable-line react-hooks/exhaustive-deps
  // saindo da tela (ex.: trocar de projeto no portfólio): grava o que ainda estava esperando
  useEffect(
    () => () => {
      if (!devData) localStorage.setItem(KEY, JSON.stringify(layoutNowRef.current));
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );

  return {
    layout,
    setLayout,
    layoutNowRef,
    stepHistory,
    canUndo: historyRef.current.past.length > 0,
    canRedo: historyRef.current.future.length > 0,
  };
}
