import { useEffect, useMemo, useRef, useState } from "react";
import { layoutOf, migrateV1, withLayout } from "../domain/factory/factory.js";
import { loadFactory, saveFactory, STORAGE_WARN_CHARS } from "./factoryStorage.js";
import { emptyHistory, record as recordHistory, redo as redoHistory, undo as undoHistory } from "../domain/history/history.js";

const FULL_NOTICE = "Não foi possível salvar: o armazenamento do navegador está cheio. Exporte um backup.";
const UNSAVABLE_NOTICE = "Não foi possível salvar neste navegador. Exporte um backup.";
let warnedUnsavable = false; // aviso de "não consegue salvar" no máximo uma vez por sessão
let warnedNearlyFull = false; // aviso de "quase cheio" no máximo uma vez por sessão

// Com os dados do site bloqueados, até ler `localStorage` lança erro: devolve null nesse caso.
const safeStorage = () => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

// Fábrica (lista de prédios) e layout do hangar ativo: estado, desfazer/refazer e gravação no navegador.
// O resto do app só enxerga `layout` (o hangar ativo); `factory` é a base com esse layout aplicado.
// devData (?data=worst|empty|one|many, só em desenvolvimento) entra no lugar da fábrica salva e nunca é gravado.
export function useLayoutStore({ devData, setNotice }) {
  const [base, setBase] = useState(() => (devData ? migrateV1(devData.layout) : loadFactory(safeStorage()).factory));
  const activeId = base.buildings[0].id;
  const [layout, setLayout] = useState(() => devData?.layout || layoutOf(base.buildings[0]));
  const factory = useMemo(() => withLayout(base, activeId, layout), [base, activeId, layout]);
  const factoryNowRef = useRef(factory);
  factoryNowRef.current = factory;
  const replaceFactory = (next) => {
    setBase(next);
    setLayout(layoutOf(next.buildings[0])); // entra no histórico como qualquer mudança
  };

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
  // cada letra (com muitos kanbans a fábrica inteira pesa para gravar). Fechar a página grava na hora.
  const persist = (f) => {
    const result = saveFactory(f, safeStorage());
    if (!result.ok) {
      if (result.error === "quota") setNotice(FULL_NOTICE);
      else if (result.error === "unknown" && !warnedUnsavable) {
        warnedUnsavable = true;
        setNotice(UNSAVABLE_NOTICE);
      }
      return;
    }
    if (result.chars >= STORAGE_WARN_CHARS && !warnedNearlyFull) {
      warnedNearlyFull = true;
      const mb = (result.chars / 1_000_000).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      setNotice(`O armazenamento do navegador está quase cheio (${mb} MB de cerca de 5 MB). Exporte um backup.`);
    }
  };
  useEffect(() => {
    if (devData) return; // dados de teste nunca sobrescrevem a fábrica salva
    const save = () => persist(factory);
    const timer = setTimeout(save, 400);
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [factory]); // eslint-disable-line react-hooks/exhaustive-deps
  // saindo da tela (ex.: trocar de projeto no portfólio): grava o que ainda estava esperando
  useEffect(
    () => () => {
      if (!devData) persist(factoryNowRef.current);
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
    factory,
    activeId,
    replaceFactory,
  };
}
