import { useEffect, useRef, useState } from "react";
import { ChevronRight, Home, Redo2, TriangleAlert, Undo2, Warehouse } from "lucide-react";
import { useSiteScene } from "../scene/site/useSiteScene.js";
import TopBar from "../ui/shell/TopBar.jsx";
import HangarCard from "../ui/site/HangarCard.jsx";
import BuildingCard from "../ui/site/BuildingCard.jsx";
import SurfaceCard from "../ui/site/SurfaceCard.jsx";
import RoadToolPanel from "../ui/site/RoadToolPanel.jsx";
import { BUILDING_TYPES, hangarsOf, isHangar, typeOf } from "../domain/factory/buildingTypes.js";
import { surfacesOf } from "../domain/factory/surfaces.js";
import { useSiteActions } from "./useSiteActions.js";
import { useRoadTool } from "./useRoadTool.js";
import { useMaterialSearch } from "./useMaterialSearch.js";
import { downloadBackup } from "./backupFile.js";
import { useStoredToggle } from "./useScreenPrefs.js";

// campos de texto ficam com o desfazer deles; barras (range) e caixas de marcar não
const typing = (el) =>
  el instanceof HTMLElement && (el.isContentEditable || /TEXTAREA|SELECT/.test(el.tagName) || (el.tagName === "INPUT" && !/^(range|checkbox|radio|button)$/.test(el.type)));

// Tela do pátio: a fábrica vista de fora. Clique seleciona um prédio (card ao lado: HangarCard ou,
// para os outros tipos, BuildingCard) ou uma peça de terreno (SurfaceCard), arrastar move, R gira
// (Shift+R, 5°), duplo clique ou "Entrar" abre o hangar (os outros prédios não têm conteúdo: não
// entram). "+ Prédio" e "+ Terreno" na barra; "Rua" liga a ferramenta de rua (useRoadTool, com o
// RoadToolPanel no lugar do card). Ctrl+Z/Ctrl+Y usam o histórico do pátio.
// viewRef guarda a câmera do pátio entre as idas e voltas ao hangar.
// cameBack: voltou de um hangar (abre com ele selecionado); na primeira abertura, nada selecionado.
// onEnter(id): entrar com o voo (useHangarTransition); flyRef/returnRef ligam o voo à cena;
// flying: voo em andamento (a cena não recebe o mouse).
// onGoToBox({ buildingId, kanbanId, slotId }): resultado da busca (na fábrica inteira) escolhido.
// onRestoreDefault(): troca a fábrica pela planta padrão (menu "Fábrica"); a câmera enquadra quando ela chega.
export default function SiteScreen({ store, notice, setNotice, viewRef, cameBack = false, devToggle = null, flying = false, onEnter, onGoToBox, onRestoreDefault, flyRef, returnRef }) {
  const canvas = useRef(null);
  const frameRef = useRef(() => {});
  const { factory, activeId, applySite, stepHistory, canUndo, canRedo } = store;
  const openHangar = onEnter || store.openHangar;
  const [selected, setSelected] = useState(cameBack ? activeId : null);
  const actions = useSiteActions({ factory, applySite, setNotice });
  const building = factory.buildings.find((b) => b.id === selected) || null;
  const surface = (!building && surfacesOf(factory).find((s) => s.id === selected)) || null;
  const select = (id) => (id && setSelected(id), id);
  const road = useRoadTool({ onFinish: (d) => select(actions.addRoad(d)), setNotice });
  // a peça selecionada sumiu (apagada, desfeita): o card fecha
  useEffect(() => {
    if (selected && !building && !surface) setSelected(null);
  }, [selected, building, surface]);
  const search = useMaterialSearch({ factory, onOtherHangar: (pick) => !flying && onGoToBox?.(pick) });
  // Número de alertas nos selos de todos os hangares: desligado por padrão, guardado no navegador.
  const [showAlerts, toggleAlerts] = useStoredToggle("logistico:site-alerts", false);

  useSiteScene({
    canvas,
    factory,
    selectedId: (building || surface)?.id ?? null,
    roadDraft: road.draft,
    showAlerts,
    refs: { viewRef, frameRef, flyRef, returnRef },
    setters: {
      setSelectedBuilding: setSelected,
      onMove: actions.move,
      onRotate: actions.rotate,
      onEnter: openHangar,
      onRoadPoint: road.add,
      onRoadFinish: road.finish,
      onMoveSurface: actions.moveSurface,
      onRotateSurface: actions.rotateSurface,
    },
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

  // Menu "Fábrica": restaurar a planta (o enquadramento espera a fábrica nova chegar à cena) e exportar.
  const restoringRef = useRef(false);
  const restoreDefault = () => {
    road.cancel();
    setSelected(null);
    restoringRef.current = true;
    onRestoreDefault?.();
    setNotice("Planta padrão restaurada.");
  };
  useEffect(() => {
    if (!restoringRef.current) return;
    restoringRef.current = false;
    frameRef.current();
  }, [factory]);
  const exportBackup = () => {
    downloadBackup(factory);
    setNotice("Backup da fábrica exportado.");
  };

  const addBuilding = (type) => select(actions.addBuilding(type));
  const addSurface = (kind) => {
    const view = flyRef?.current?.view();
    select(actions.addSurface(kind, view ? { x: view.x, z: view.z } : undefined));
  };
  const help = road.active
    ? "Clique para pôr pontos · duplo clique ou Enter conclui · Esc cancela"
    : building
      ? `Arraste para mover · R gira 90° · Shift+R gira 5°${isHangar(building) ? " · duplo clique entra" : ""}`
      : surface
        ? `Arraste para mover${surface.kind === "road" ? "" : " · R gira 90° · Shift+R gira 5°"}`
        : null;
  const hangarCount = hangarsOf(factory).length;

  return (
    <div className={flying ? "log-app log-yard log-flying" : "log-app log-yard"} inert={flying ? "" : undefined}>
      <TopBar
        mode="site"
        hangarCount={hangarCount}
        notice={notice}
        onAddBuilding={addBuilding}
        onAddSurface={addSurface}
        onStartRoad={road.start}
        onRestoreDefault={restoreDefault}
        onExportBackup={exportBackup}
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
          <button className={showAlerts ? "active soft" : ""} onClick={toggleAlerts} aria-pressed={showAlerts} aria-label="Mostrar alertas" title="Mostrar alertas de estoque de todos os hangares">
            <TriangleAlert size={18} />
            <span>{showAlerts ? "Esconder alertas" : "Mostrar alertas"}</span>
          </button>
        </nav>
        {help && <div className="log-key-help">{help}</div>}
      </section>
      <div className="log-cards">
        {road.active ? (
          <RoadToolPanel draft={road.draft} onWidth={road.setWidth} onClosed={road.setClosed} onFinish={road.finish} onCancel={road.cancel} />
        ) : surface ? (
          <SurfaceCard
            key={surface.id}
            surface={surface}
            onUpdate={(patch) => actions.updateSurface(surface.id, patch)}
            onRotate={(deg) => actions.rotateSurface(surface.id, deg, false)}
            onRemove={() => actions.removeSurface(surface.id) && setSelected(null)}
            onClose={() => setSelected(null)}
          />
        ) : building && !isHangar(building) ? (
          <BuildingCard
            key={building.id}
            building={building}
            onUpdate={(patch) => actions.update(building.id, patch)}
            onRotate={(deg) => actions.rotate(building.id, deg, false)}
            onRemove={() => actions.remove(building.id) && setSelected(null)}
            onClose={() => setSelected(null)}
          />
        ) : building ? (
          <HangarCard
            key={building.id}
            building={building}
            canRemove={hangarCount > 1}
            onUpdate={(patch) => actions.update(building.id, patch)}
            onEnter={() => openHangar(building.id)}
            onRemove={() => actions.remove(building.id) && setSelected(null)}
            onClose={() => setSelected(null)}
          />
        ) : (
          <aside className="log-card log-yard-list" aria-label="Prédios da fábrica">
            <span className="log-eyebrow">
              <Warehouse size={13} /> Prédios da fábrica
            </span>
            {factory.buildings.map((b) => (
              <button key={b.id} className="log-yard-row" title={b.name || "Sem nome"} onClick={() => setSelected(b.id)}>
                <span className="log-code">{b.id}</span>
                <span className="log-yard-row-name">{b.name || "Sem nome"}</span>
                <small>
                  {BUILDING_TYPES[typeOf(b.type)].label} ·{" "}
                  {b.width} × {b.depth} m
                </small>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            ))}
            <small className="log-yard-hint">Clique num prédio para editar; duplo clique num hangar entra.</small>
          </aside>
        )}
      </div>
      {devToggle}
    </div>
  );
}
