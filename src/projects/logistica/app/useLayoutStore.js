import { useEffect, useMemo, useRef, useState } from "react";
import { layoutOf, migrateV1, withLayout } from "../domain/factory/factory.js";
import { restoreSiteChecked, updateBuilding } from "../domain/factory/site.js";
import { hangarsOf, isHangar } from "../domain/factory/buildingTypes.js";
import { minHallFor } from "../domain/hangar/hallSize.js";
import { hangarParam, parseHangarParam, withoutHangarParam } from "../domain/search/searchFactory.js";
import { loadFactory, saveFactory, STORAGE_WARN_CHARS } from "./factoryStorage.js";
import { emptyHistory, record as recordHistory, redo as redoHistory, undo as undoHistory } from "../domain/history/history.js";

const FULL_NOTICE = "Não foi possível salvar: o armazenamento do navegador está cheio. Exporte um backup.";
const UNSAVABLE_NOTICE = "Não foi possível salvar neste navegador. Exporte um backup.";
let warnedUnsavable = false; // aviso de "não consegue salvar" no máximo uma vez por sessão
const droppedNotice = (n) => `${n} item(ns) do pátio com dados inválidos foram ignorados.`;
let warnedDropped = false; // aviso de "prédios ignorados" no máximo uma vez por sessão
let warnedNearlyFull = false; // aviso de "quase cheio" no máximo uma vez por sessão

// Com os dados do site bloqueados, até ler `localStorage` lança erro: devolve null nesse caso.
const safeStorage = () => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

// Fábrica (lista de prédios), hangar ativo e modo da tela: estado, desfazer/refazer e gravação.
// Telas do hangar só enxergam `layout` (o hangar ativo); `factory` é a base com esse layout aplicado.
// Históricos: um por hangar (Map por id, só mudanças feitas dentro dele) e um do pátio (cascas:
// posição, giro, nome, tamanho, portões, docas, criar e apagar). Ctrl+Z usa o do modo atual.
// devData (?data=worst|empty|one|many|factory, só em desenvolvimento) entra no lugar da fábrica salva e nunca é gravado.
export function useLayoutStore({ devData, setNotice }) {
  const droppedRef = useRef(0);
  const [base, setBase] = useState(() => {
    if (devData) return devData.factory || migrateV1(devData.layout);
    const loaded = loadFactory(safeStorage());
    droppedRef.current = loaded.dropped;
    return loaded.factory;
  });
  // Link direto (?hangar=H-02, sem diferenciar maiúsculas): abre direto nesse hangar, sem voo.
  // Código que não existe: abre o pátio com um aviso.
  const [link] = useState(() => {
    const search = typeof location === "undefined" ? "" : location.search;
    return { asked: hangarParam(search).slice(0, 12), id: parseHangarParam(search, base) };
  });
  useEffect(() => {
    if (droppedRef.current > 0 && !warnedDropped) {
      warnedDropped = true;
      setNotice(droppedNotice(droppedRef.current));
    }
    if (link.asked && !link.id) setNotice(`Hangar ${link.asked} não encontrado.`);
    // o link já foi usado: recarregar a página não reabre o hangar nem repete o aviso
    if (link.asked && typeof history !== "undefined") history.replaceState(history.state, "", location.pathname + withoutHangarParam(location.search) + location.hash);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Ao abrir: o hangar do link; sem link, pátio se houver mais de um prédio (de qualquer tipo); com
  // um só, direto no hangar. O hangar ativo é sempre um hangar (o primeiro, sem link).
  const [mode, setMode] = useState(() => (link.id ? "hangar" : link.asked || base.buildings.length > 1 ? "site" : "hangar"));
  const [activeId, setActiveId] = useState(() => link.id || hangarsOf(base)[0].id);
  const [layout, setLayout] = useState(() => (link.id ? layoutOf(base.buildings.find((b) => b.id === link.id)) : devData?.layout || layoutOf(hangarsOf(base)[0])));
  const factory = useMemo(() => withLayout(base, activeId, layout), [base, activeId, layout]);
  const factoryNowRef = useRef(factory);
  factoryNowRef.current = factory;
  const layoutNowRef = useRef(layout);
  layoutNowRef.current = layout;

  // ---------- histórico de cada hangar ----------
  // Toda mudança do layout entra no histórico do hangar ativo (mudanças seguidas e rápidas viram um
  // passo só). Trocar de hangar ou receber uma mudança do pátio carrega o layout sem registrar.
  const historiesRef = useRef(new Map());
  const historyOf = (id) => historiesRef.current.get(id) || emptyHistory();
  const [, bumpHistory] = useState(0);
  const prevLayoutRef = useRef(layout);
  const skipLayoutRef = useRef(null);
  const loadLayout = (next) => {
    skipLayoutRef.current = next;
    setLayout(next);
  };
  useEffect(() => {
    const prev = prevLayoutRef.current;
    prevLayoutRef.current = layout;
    if (prev === layout) return;
    if (skipLayoutRef.current === layout) {
      skipLayoutRef.current = null;
      return;
    }
    historiesRef.current.set(activeId, recordHistory(historyOf(activeId), prev, Date.now()));
    bumpHistory((n) => n + 1);
  }, [layout]); // eslint-disable-line react-hooks/exhaustive-deps

  const stepHangarHistory = (direction) => {
    const now = layoutNowRef.current;
    const result = (direction < 0 ? undoHistory : redoHistory)(historyOf(activeId), now);
    if (!result) return setNotice(direction < 0 ? "Nada para desfazer." : "Nada para refazer.");
    // tamanho, portões e docas são passos do pátio: o desfazer do hangar não mexe neles
    const restored = { ...result.layout, hall: now.hall, gates: now.gates, docks: now.docks };
    const min = minHallFor(restored);
    if (min.width > now.hall.width || min.depth > now.hall.depth) return setNotice("Não dá para desfazer: o hangar ficou menor que esse passo. Aumente o tamanho antes.");
    historiesRef.current.set(activeId, result.history);
    loadLayout(restored);
    bumpHistory((n) => n + 1);
    setNotice(direction < 0 ? "Desfeito (Ctrl+Y refaz)." : "Refeito.");
  };

  // ---------- pátio ----------
  const siteHistoryRef = useRef(emptyHistory());
  // Troca a fábrica inteira e recarrega o layout ativo dela (portões, docas e tamanho novos não
  // são sobrescritos pelo layout antigo). Prédio apagado perde o histórico do hangar.
  const commitSite = (next) => {
    for (const b of factoryNowRef.current.buildings) {
      const n = next.buildings.find((o) => o.id === b.id);
      if (!n) historiesRef.current.delete(b.id);
    }
    const active = next.buildings.find((b) => b.id === activeId && isHangar(b)) || hangarsOf(next)[0];
    setBase(next);
    setActiveId(active.id);
    loadLayout(layoutOf(active));
    factoryNowRef.current = next; // as ações do pátio calculam a partir da fábrica do render (atualizada no próximo render)
    bumpHistory((n) => n + 1);
  };
  const applySite = (next) => {
    siteHistoryRef.current = recordHistory(siteHistoryRef.current, factoryNowRef.current, Date.now());
    commitSite(next);
  };
  const stepSiteHistory = (direction) => {
    const now = factoryNowRef.current;
    const result = (direction < 0 ? undoHistory : redoHistory)(siteHistoryRef.current, now);
    if (!result) return setNotice(direction < 0 ? "Nada para desfazer." : "Nada para refazer.");
    // a foto antiga pode não caber mais (ex.: um hangar cresceu depois): recusa sem mexer no histórico
    const restored = restoreSiteChecked(result.layout, now);
    if (!restored) return setNotice("Não cabe aqui: precisa de 6 m livres em volta.");
    siteHistoryRef.current = result.history;
    commitSite(restored);
    setNotice(direction < 0 ? "Desfeito (Ctrl+Y refaz)." : "Refeito.");
  };

  // Tamanho do hangar ativo (card dentro do hangar): é um passo do pátio, como no card do pátio.
  const resizeActive = (size) => {
    const next = updateBuilding(factoryNowRef.current, activeId, size);
    if (!next) return false;
    applySite(next);
    return true;
  };

  // Entrar num hangar: grava o layout atual na fábrica e carrega o do prédio escolhido.
  // show: false carrega sem trocar de tela (o voo de entrada monta o hangar escondido antes).
  const openHangar = (id, { show = true } = {}) => {
    const f = factoryNowRef.current;
    const b = f.buildings.find((o) => o.id === id);
    if (!b || !isHangar(b)) return; // prédio sem conteúdo: não há o que abrir
    setBase(f);
    setActiveId(id);
    loadLayout(layoutOf(b));
    if (show) setMode("hangar");
  };
  // Backup restaurado: fábrica nova, históricos zerados (não dá para desfazer a restauração).
  const replaceFactory = (next) => {
    historiesRef.current.clear();
    siteHistoryRef.current = emptyHistory();
    setBase(next);
    const first = hangarsOf(next)[0];
    setActiveId(first.id);
    loadLayout(layoutOf(first));
    bumpHistory((n) => n + 1);
  };
  const stepHistory = mode === "site" ? stepSiteHistory : stepHangarHistory;
  const current = mode === "site" ? siteHistoryRef.current : historyOf(activeId);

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
    canUndo: current.past.length > 0,
    canRedo: current.future.length > 0,
    factory,
    activeId,
    openHangar,
    mode,
    setMode,
    applySite,
    stepSiteHistory,
    siteHistory: siteHistoryRef.current,
    resizeActive,
    replaceFactory,
  };
}
