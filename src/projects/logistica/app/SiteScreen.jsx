import { useEffect, useRef, useState } from "react";
import { ChevronRight, Home, Redo2, Undo2, Warehouse } from "lucide-react";
import { useSiteScene } from "../scene/site/useSiteScene.js";
import TopBar from "../ui/shell/TopBar.jsx";
import HangarCard from "../ui/site/HangarCard.jsx";
import { useSiteActions } from "./useSiteActions.js";
import { useMaterialSearch } from "./useMaterialSearch.js";

// campos de texto ficam com o desfazer deles; barras (range) e caixas de marcar não
const typing = (el) =>
  el instanceof HTMLElement && (el.isContentEditable || /TEXTAREA|SELECT/.test(el.tagName) || (el.tagName === "INPUT" && !/^(range|checkbox|radio|button)$/.test(el.type)));

// Tela do pátio: a fábrica vista de fora. Clique seleciona um hangar (card ao lado), arrastar move,
// R gira (Shift+R, 5°), duplo clique ou "Entrar" abre o hangar. Ctrl+Z/Ctrl+Y usam o histórico do pátio.
// viewRef guarda a câmera do pátio entre as idas e voltas ao hangar.
// cameBack: voltou de um hangar (abre com ele selecionado); na primeira abertura, nada selecionado.
// onEnter(id): entrar com o voo (useHangarTransition); flyRef/returnRef ligam o voo à cena;
// flying: voo em andamento (a cena não recebe o mouse).
// onGoToBox({ buildingId, kanbanId, slotId }): resultado da busca (na fábrica inteira) escolhido.
export default function SiteScreen({ store, notice, setNotice, viewRef, cameBack = false, devToggle = null, flying = false, onEnter, onGoToBox, flyRef, returnRef }) {
  const canvas = useRef(null);
  const frameRef = useRef(() => {});
  const { factory, activeId, applySite, stepHistory, canUndo, canRedo } = store;
  const openHangar = onEnter || store.openHangar;
  const [selected, setSelected] = useState(cameBack ? activeId : null);
  const actions = useSiteActions({ factory, applySite, setNotice });
  const building = factory.buildings.find((b) => b.id === selected) || null;
  const search = useMaterialSearch({ factory, onOtherHangar: (pick) => !flying && onGoToBox?.(pick) });

  useSiteScene({
    canvas,
    factory,
    selectedId: building?.id ?? null,
    refs: { viewRef, frameRef, flyRef, returnRef },
    setters: { setSelectedBuilding: setSelected, onMove: actions.move, onRotate: actions.rotate, onEnter: openHangar },
  });

  const flyingRef = useRef(flying); // no meio do voo, desfazer mudaria o destino
  flyingRef.current = flying;
  const stepRef = useRef(stepHistory);
  stepRef.current = stepHistory;
  useEffect(() => {
    const onKey = (e) => {
      const k = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey) || (k !== "z" && k !== "y") || typing(e.target) || flyingRef.current) return;
      e.preventDefault();
      stepRef.current(k === "y" || e.shiftKey ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const add = () => setSelected(actions.add());
  const count = factory.buildings.length;

  return (
    <div className={flying ? "log-app log-yard log-flying" : "log-app log-yard"} inert={flying ? "" : undefined}>
      <TopBar
        mode="site"
        hangarCount={count}
        notice={notice}
        onAddHangar={add}
        query={search.query}
        onQuery={search.changeQuery}
        searchResults={search.searchResults}
        searchGroups={search.searchGroups}
        onPickResult={search.pickResult}
        recent={search.searchMemory.recent}
        favs={search.searchMemory.favs}
        onToggleFav={search.toggleFav}
      />
      <section className="log-stage">
        <div className="log-canvas" ref={canvas} />
        <nav className="log-rail log-tools" aria-label="Histórico do pátio">
          <button onClick={() => stepHistory(-1)} disabled={!canUndo} aria-label="Desfazer" title="Desfazer (Ctrl+Z)">
            <Undo2 size={18} />
            <span>Desfazer · Ctrl+Z</span>
          </button>
          <button onClick={() => stepHistory(1)} disabled={!canRedo} aria-label="Refazer" title="Refazer (Ctrl+Y)">
            <Redo2 size={18} />
            <span>Refazer · Ctrl+Y</span>
          </button>
          <i className="log-rail-sep" />
          <button onClick={() => frameRef.current()} aria-label="Enquadrar o pátio" title="Enquadrar o pátio">
            <Home size={18} />
            <span>Enquadrar o pátio</span>
          </button>
        </nav>
        {building && <div className="log-key-help">Arraste para mover · R gira 90° · Shift+R gira 5° · duplo clique entra</div>}
      </section>
      <div className="log-cards">
        {building ? (
          <HangarCard
            key={building.id}
            building={building}
            canRemove={count > 1}
            onUpdate={(patch) => actions.update(building.id, patch)}
            onEnter={() => openHangar(building.id)}
            onRemove={() => actions.remove(building.id) && setSelected(null)}
            onClose={() => setSelected(null)}
          />
        ) : (
          <aside className="log-card log-yard-list" aria-label="Hangares da fábrica">
            <span className="log-eyebrow">
              <Warehouse size={13} /> Hangares da fábrica
            </span>
            {factory.buildings.map((b) => (
              <button key={b.id} className="log-yard-row" onClick={() => setSelected(b.id)}>
                <span className="log-code">{b.id}</span>
                <span className="log-yard-row-name">{b.name || "Sem nome"}</span>
                <small>
                  {b.width} × {b.depth} m
                </small>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            ))}
            <small className="log-yard-hint">Clique num hangar para editar; duplo clique entra.</small>
          </aside>
        )}
      </div>
      {devToggle}
    </div>
  );
}
