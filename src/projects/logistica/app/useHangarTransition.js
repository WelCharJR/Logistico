import { useEffect, useRef, useState } from "react";
import { viewToLocal, viewToWorld } from "../domain/factory/pose.js";
import { isHangar } from "../domain/factory/buildingTypes.js";

// Se um voo não terminar (aba escondida, tela desmontada no meio), a troca acontece assim mesmo.
const FLIGHT_GUARD_MS = 5000;

// marcas de desempenho só para medir (desenvolvimento ou build com VITE_PERF=1)
const MEASURE = !!(import.meta.env?.DEV || import.meta.env?.VITE_PERF === "1");
const mark = (name) => MEASURE && performance.mark?.(name);

const reducedMotion = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Entrar e sair dos hangares com a câmera voando, e o último hangar visitado guardado.
//   phase: "site" | "entering" (pátio voando até o portão) | "hangar" | "leaving" (hangar voltando ao portão)
//   enter(id): carrega o hangar e monta a tela dele escondida (a montagem pesa: acontece no clique,
//     antes de a câmera andar, e as estantes são montadas durante o voo); o pátio voa até a abertura
//     (flyIn); no fim mostra o hangar, que começa no portão (arriveRef, vista local) e completa o voo
//     até a vista padrão.
//   leave(): o hangar volta ao portão (doorRef); o pátio abre ali (viewRef) e recua até a vista
//     anterior com o telhado voltando (returnRef).
//   hop(id, vista local): duplo clique noutro prédio visto de dentro: o novo hangar parte da câmera atual.
//   visit(id): entrar vindo de qualquer lugar (busca): do pátio é enter; de outro hangar, sai
//     (leave) e entra quando o pátio aparece. No mesmo hangar, não faz nada (devolve false).
//   enter, hop e visit só valem para hangares: com outro prédio não fazem nada e devolvem false.
//   forget(): esquece o hangar guardado (a fábrica foi trocada inteira).
//   hangarId: o HangarScreen que fica montado (visível no hangar, escondido no pátio); null = nenhum.
// Com prefers-reduced-motion, troca direto.
export function useHangarTransition({ store, siteViewRef }) {
  const [flight, setFlight] = useState(null); // { kind: "entering" | "leaving", id }
  const phase = flight?.kind || store.mode;
  const refs = {
    flyRef: useRef(null), // SiteScreen: { enter(id, onDone), view() }
    returnRef: useRef(null), // pedido de voo de volta no pátio: { id, to }
    arriveRef: useRef(null), // HangarScreen: vista de chegada (local)
    doorRef: useRef(null), // HangarScreen: { depart(onDone) }
  };
  const backViewRef = useRef(null); // vista do pátio antes de entrar (a saída volta para ela)
  const tokenRef = useRef(null);
  const lastRef = useRef(null);
  // Casca do hangar guardado (tamanho, altura, portões, docas): mudada no pátio, o palco escondido teria de
  // ser refeito inteiro (pesado, sem pré-aquecimento). Em vez disso o cache é descartado e a próxima
  // entrada monta de novo pelo caminho escondido, por partes.
  const shellKey = [store.layout.hall?.width, store.layout.hall?.depth, store.layout.hall?.height, store.layout.gates?.start, store.layout.gates?.end, store.layout.docks].join("x");
  const lastShellRef = useRef(null);
  const staleRef = useRef(false);
  if (store.mode === "hangar") {
    lastRef.current = store.activeId;
    lastShellRef.current = shellKey;
    staleRef.current = false;
  } else if (lastRef.current === store.activeId && lastShellRef.current !== shellKey) staleRef.current = true;
  const buildingOf = (id) => store.factory.buildings.find((b) => b.id === id);
  const hangarOf = (id) => {
    const b = buildingOf(id);
    return b && isHangar(b) ? b : null;
  };

  // Um voo de cada vez; finish só vale uma vez (fim do voo ou guarda de tempo).
  const begin = (kind, id, finish) => {
    const token = {};
    tokenRef.current = token;
    setFlight({ kind, id });
    const once = (...args) => {
      if (tokenRef.current !== token) return;
      tokenRef.current = null;
      clearTimeout(timer);
      finish(...args);
    };
    const timer = setTimeout(() => once(null), FLIGHT_GUARD_MS);
    return once;
  };

  const enter = (id) => {
    const b = hangarOf(id);
    if (phase !== "site" || !b) return false;
    refs.returnRef.current = null; // um recuo do pátio ainda em andamento não volta depois
    backViewRef.current = refs.flyRef.current?.view() ?? null;
    if (reducedMotion() || !refs.flyRef.current) {
      refs.arriveRef.current = {}; // direto na vista padrão
      store.openHangar(id);
      return true;
    }
    // no fim: o hangar começa na vista do portão (convertida para o local) e aparece
    const open = (viewWorld) => {
      mark("logistico:swap");
      refs.arriveRef.current = viewWorld ? viewToLocal(b, viewWorld) : {};
      setFlight(null);
      store.setMode("hangar");
    };
    mark("logistico:enter");
    store.openHangar(id, { show: false }); // grava o layout ativo na fábrica e carrega o do prédio
    const done = begin("entering", id, open);
    // dois quadros: o primeiro monta a tela escondida; o voo começa depois, sem tranco no meio
    requestAnimationFrame(() => requestAnimationFrame(() => (refs.flyRef.current?.enter(id, done) ? null : done(null))));
    return true;
  };

  const leave = () => {
    if (phase !== "hangar") return;
    const id = store.activeId;
    const show = (viewWorld) => {
      if (viewWorld) {
        siteViewRef.current = viewWorld; // o pátio abre no portão...
        refs.returnRef.current = { id, to: backViewRef.current }; // ...e recua até a vista anterior
      } else if (backViewRef.current) siteViewRef.current = backViewRef.current;
      setFlight(null);
      store.setMode("site");
    };
    const door = refs.doorRef.current;
    if (reducedMotion() || !door) return show(null);
    door.depart(begin("leaving", id, show));
  };

  const hop = (id, view) => {
    const from = buildingOf(store.activeId);
    const to = hangarOf(id);
    if (phase !== "hangar" || !from || !to || id === store.activeId) return false;
    refs.arriveRef.current = view ? viewToLocal(to, viewToWorld(from, view)) : {};
    store.openHangar(id);
    return true;
  };

  // Saindo para entrar noutro: o pátio aparece (e a cena dele liga o voo) e então entra. A saída
  // continua voltando para a vista do pátio de antes da primeira entrada.
  const queuedRef = useRef(null);
  // Devolve false quando não vai entrar (fase errada, mesmo hangar, prédio que não existe ou não é hangar).
  const visit = (id) => {
    if (!hangarOf(id)) return false;
    if (phase === "site") return enter(id);
    if (phase !== "hangar" || id === store.activeId) return false;
    queuedRef.current = { id, back: backViewRef.current };
    leave();
    return true;
  };
  useEffect(() => {
    const queued = queuedRef.current;
    if (phase !== "site" || !queued) return;
    queuedRef.current = null;
    enter(queued.id);
    backViewRef.current = queued.back;
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cache: o último hangar fica montado no pátio. Entrando noutro, ele já é o ativo e é montado
  // escondido no começo do voo (o anterior sai).
  const entering = flight?.kind === "entering" ? flight.id : null;
  const shown = entering || (staleRef.current ? null : lastRef.current);
  // Fábrica trocada inteira (restaurar a planta): o hangar guardado sai (o HangarScreen escondido
  // desmonta no próximo render) e a próxima entrada monta de novo.
  const forget = () => {
    lastRef.current = null;
    lastShellRef.current = null;
    staleRef.current = false;
  };
  return { phase, enter, leave, hop, visit, forget, hangarId: shown && shown === store.activeId ? shown : null, refs };
}
