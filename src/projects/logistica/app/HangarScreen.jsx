import { useEffect, useRef, useState } from "react";
import { overviewFor, useHangarScene } from "../scene/hangar/useHangarScene.js";
import { DAY_MODES } from "../scene/core/dayNight.js";
import { sanitizeHall } from "../domain/hangar/hallSize.js";
import { alertBadge, stockAlertsCached } from "../domain/stock/stock.js";
import { List } from "lucide-react";
import AreaPresetCard from "../ui/hangar/AreaPresetCard.jsx";
import NavCard from "../ui/hangar/NavCard.jsx";
import HallSizeCard from "../ui/hangar/HallSizeCard.jsx";
import TopBar from "../ui/shell/TopBar.jsx";
import ScenePanel from "../ui/shell/ScenePanel.jsx";
import KanbanModal from "../ui/hangar/KanbanModal.jsx";
import KpiCards from "../ui/shell/KpiCards.jsx";
import DetailCard from "../ui/hangar/DetailCard.jsx";
import ListCard from "../ui/hangar/ListCard.jsx";
import TrackCard from "../ui/hangar/TrackCard.jsx";
import InventoryDrawer from "../ui/inventory/InventoryDrawer.jsx";
import { useMaterialSearch } from "./useMaterialSearch.js";
import { useHangarNav } from "./useHangarNav.js";
import { useHangarActions } from "./useHangarActions.js";
import { useDrawingTools } from "./useDrawingTools.js";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts.js";
import { useScreenPrefs } from "./useScreenPrefs.js";

// Tela do hangar: estado da tela, ligação dos hooks (app/use*.js) com a cena 3D e os cards.
// store: o que vem de useLayoutStore (o hangar ativo); notice/setNotice: a mensagem da barra de cima.
// active: false = escondida no pátio (cache do último hangar); flying: voo de entrada/saída;
// onLeave/onEnterOther/arriveRef/doorRef: o voo (useHangarTransition); onGoToBox/pickRef: caixa
// noutro hangar (busca, gaveta) e a caixa pedida antes de entrar neste (useMaterialSearch).
export default function HangarScreen({ store, notice, setNotice, devToggle = null, active = true, flying = false, onLeave, onEnterOther, onGoToBox, pickRef, arriveRef, doorRef }) {
  const canvas = useRef(null);
  const { layout, setLayout, stepHistory, canUndo, canRedo, factory, replaceFactory } = store;
  const [selected, setSelected] = useState(null);
  const [viewOnly, setViewOnly] = useState(false);
  const viewOnlyRef = useRef(false);
  const zoomRef = useRef(() => {});
  const focusRef = useRef(() => {});
  const viewRef = useRef(null);
  const [inspectedKanban, setInspectedKanban] = useState(null);
  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [focusedSlotId, setFocusedSlotId] = useState(null);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  // Gaveta de materiais ou janela do kanban abertas: a cena fica congelada atrás (desfocada),
  // sem redesenhar a cada quadro, para digitar sem travar.
  const overlayRef = useRef(false);
  overlayRef.current = inventoryOpen || !!inspectedKanban;
  const [hallOpen, setHallOpen] = useState(false);
  const resetView = () => {
    const view = overviewFor(layout.hall);
    focusRef.current(view.x, view.z, view.radius, view.angle);
  };
  const applyHall = (size) => {
    // passo do histórico do pátio (o tamanho também decide a colisão com os outros prédios)
    if (!store.resizeActive(sanitizeHall(size))) return setNotice("Não cabe aqui: precisa de 6 m livres em volta.");
    viewRef.current = { reset: true }; // a cena é recriada já enquadrando o novo tamanho
    setHallOpen(false);
    const s = sanitizeHall(size);
    setNotice(`Hangar redimensionado para ${s.width} × ${s.depth} m, ${s.height.toLocaleString("pt-BR")} m de altura (Ctrl+Z no pátio desfaz).`);
  };
  const marksRef = useRef(new Set());
  // Pedido para abrir uma caixa no 3D (resultado da busca); a cena atende no próximo quadro.
  const openSlotRef = useRef(null);
  // Kanban selecionado: a cena nunca esmaece essa estante.
  const selectedRef = useRef(null);
  const { dayMode, setDayMode, dayModeRef, helpOpen, setHelpOpen, closeHelp, listOpen, setListOpen, showStructure, setShowStructure, showGrid, setShowGrid, layerRefs, toggleLayer } = useScreenPrefs();
  const { query, changeQuery, searchResults, searchGroups, localResults, localGroups, xrayRef, searchMemory, toggleFav, pickResult, pickFromList } = useMaterialSearch({
    factory, activeId: store.activeId, onOtherHangar: (pick) => !flying && onGoToBox?.(pick), active, pickRef, arriveRef,
    layout, setSelected, setSelectedSlotId, setFocusedSlotId, setNotice, focusRef, openSlotRef,
  });
  // Pinos no 3D: kanban selecionado + kanbans com resultado da busca neste hangar.
  selectedRef.current = selected;
  marksRef.current = new Set([selected, ...localResults.map((r) => r.kanban.id)].filter((id) => layout.kanbans.some((k) => k.id === id)));
  const kanbanPositions = layout.kanbans.map(({ id, x, z, rotation }) => id + ":" + x + ":" + z + ":" + (rotation || 0)).join("|");

  const nav = useHangarNav({ layout, kanbanPositions, query, searchGroups: localGroups, pickResult, setSelected, setHallOpen, setNotice, focusRef });
  const { navRef, navOpen, setNavOpen, openNav, closeNav, locating, me, picking, setPicking, ranked, destination, setDestId, steps, walk, setWalk, walked, startWalk } = nav;
  const { grid, stockByKanban, skipped, targetArea, navTerm } = nav;

  const actions = useHangarActions({
    layout, setLayout, factory, replaceFactory, setNotice, viewOnly, setSelected, inspectedKanban, setInspectedKanban,
    selectedSlotId, setSelectedSlotId, setFocusedSlotId, setInventoryOpen, focusRef, viewRef, resetView,
  });
  const { addKanban, rotateKanban, renameKanban, openKanban, closeKanban, updateSlot, addItem, removeItem } = actions;
  const { exportBackup, importBackup, addDemoAreas, applyDemoContents, applyDemoStock } = actions;

  const drawing = useDrawingTools({ layout, setLayout, setNotice, viewOnly, selected, setSelected, focusRef });
  const { tool, setTool, toolRef, pathType, pathTypeRef, draft, setDraft, draftRef, cursorWorld, setCursorWorld, cursorScreen, setCursorScreen } = drawing;
  const { snapToGrid, snapRef, clearPreviewRef, areaPreset, setAreaPreset, presetRef, timelapse, timelapseRef } = drawing;
  const { chooseTool, choosePathType, finishDrawing, cancelDrawing, rotatePreset, changeArea, rotateAreaBy, fitArea, updateArea } = drawing;
  const { removeSelected, setPathWidth, toggleSnap, startTimelapse, stopTimelapse } = drawing;

  // Duplo clique noutro prédio do pátio (visto de dentro do hangar): voa para dentro dele.
  // Com a ferramenta de área ou caminho, o duplo clique é desenho: não troca de hangar (perderia o rascunho).
  // Casca de um prédio que não é hangar: não faz nada (hop recusa).
  const onEnterOtherRef = useRef(null);
  onEnterOtherRef.current = (id, view) => {
    if (flying || toolRef.current !== "select") return;
    if (onEnterOther?.(id, view)) setSelected(null); // prédio que não é hangar: hop devolve false e nada muda
  };
  useHangarScene({
    canvas, layout, kanbanPositions, selectedId: selected, showStructure, showGrid, factory, activeId: store.activeId, active,
    refs: {
      toolRef, draftRef, pathTypeRef, snapRef, layerRefs, clearPreviewRef, zoomRef, focusRef, viewRef, viewOnlyRef,
      marksRef, openSlotRef, navRef, selectedRef, presetRef, dayModeRef, timelapseRef, xrayRef, overlayRef, onEnterOtherRef, arriveRef, doorRef,
    },
    setters: { setLayout, setSelected, setSelectedSlotId, setNotice, setDraft, setCursorWorld, setCursorScreen },
  });

  const inspected = layout.kanbans.find((k) => k.id === inspectedKanban);
  const toggleViewOnly = () => {
    const next = !viewOnly;
    viewOnlyRef.current = next;
    setViewOnly(next);
    if (next) {
      toolRef.current = "select";
      setTool("select");
      draftRef.current = [];
      setDraft([]);
      setCursorWorld(null);
      setCursorScreen(null);
      clearPreviewRef.current();
    }
  };

  useKeyboardShortcuts({ enabled: active && !flying, layout, setLayout, setNotice, viewOnly, tool, selected, areaPreset, rotatePreset, rotateAreaBy, changeArea, rotateKanban, stepHistory });
  useEffect(() => {
    if (focusedSlotId) document.getElementById("slot-" + focusedSlotId)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focusedSlotId, inspectedKanban]);
  return (
    <div className={"log-app" + (viewOnly ? " log-view-only" : "") + (flying ? " log-flying" : "")} style={active ? undefined : { display: "none" }} inert={flying ? "" : undefined}>
      <TopBar
        building={factory.buildings.find((b) => b.id === store.activeId)}
        onGoSite={onLeave || (() => store.setMode("site"))}
        query={query}
        onQuery={changeQuery}
        searchResults={searchResults}
        searchGroups={searchGroups}
        onPickResult={pickResult}
        recent={searchMemory.recent}
        favs={searchMemory.favs}
        onToggleFav={toggleFav}
        notice={notice}
        viewOnly={viewOnly}
        onToggleViewOnly={toggleViewOnly}
        showGrid={showGrid}
        showStructure={showStructure}
        onToggleGrid={() => toggleLayer("grid", setShowGrid, showGrid)}
        onToggleStructure={() => toggleLayer("structure", setShowStructure, showStructure)}
        dayMode={dayMode}
        onCycleDayMode={() => setDayMode((m) => DAY_MODES[(DAY_MODES.indexOf(m) + 1) % DAY_MODES.length])}
        onAddKanban={addKanban}
        onOpenInventory={() => setInventoryOpen(true)}
        onOpenHall={() => {
          setHallOpen((open) => !open);
          setNavOpen(false);
        }}
        hallOpen={hallOpen}
        onOpenNav={() => (navOpen ? closeNav() : openNav())}
        navOpen={navOpen}
        badge={alertBadge(stockAlertsCached(layout.kanbans))}
        kpiPanel={<KpiCards layout={layout} panel />}
        helpOpen={helpOpen}
        onToggleHelp={() => (helpOpen ? closeHelp() : setHelpOpen(true))}
      />
      <ScenePanel
        canvasRef={canvas}
        viewOnly={viewOnly}
        tool={tool}
        pathType={pathType}
        snapToGrid={snapToGrid}
        draft={draft}
        cursorWorld={cursorWorld}
        cursorScreen={cursorScreen}
        onChooseTool={chooseTool}
        onChoosePathType={choosePathType}
        onToggleSnap={toggleSnap}
        onFinish={finishDrawing}
        onCancel={cancelDrawing}
        onZoom={(amount) => zoomRef.current(amount)}
        onResetView={() => resetView()}
        showKeyHelp={!viewOnly && !!selected && tool === "select"}
        onUndo={() => stepHistory(-1)}
        onRedo={() => stepHistory(1)}
        canUndo={canUndo}
        canRedo={canRedo}
      />
      <div className="log-cards">
        <DetailCard
          layout={layout}
          selected={selected}
          viewOnly={viewOnly}
          selectedSlotId={selectedSlotId}
          onClose={() => setSelected(null)}
          onRenameKanban={renameKanban}
          onRotateKanban={rotateKanban}
          onOpenKanban={openKanban}
          onPathWidth={setPathWidth}
          onUpdateArea={updateArea}
          onRotateArea={rotateAreaBy}
          onFitArea={fitArea}
          onRouteToArea={(id) => openNav(id)}
          timelapse={timelapse}
          onTimelapse={startTimelapse}
          onStopTimelapse={stopTimelapse}
          onRemove={removeSelected}
          showHelp={helpOpen}
          onCloseHelp={closeHelp}
        />
        {layout.kanbans.some((k) => k.id === selected) && <TrackCard layout={layout} selected={selected} selectedSlotId={selectedSlotId} onOpenKanban={openKanban} />}
        {listOpen ? (
          <ListCard layout={layout} selected={selected} onPick={pickFromList} onClose={() => setListOpen(false)} />
        ) : (
          <button className="log-card log-list-pill" onClick={() => setListOpen(true)} title="Abrir a lista de kanbans, áreas e caminhos">
            <List size={16} /> Lista
            <small>
              {layout.kanbans.length} {layout.kanbans.length === 1 ? "kanban" : "kanbans"} · {layout.areas.length} {layout.areas.length === 1 ? "área" : "áreas"}
            </small>
          </button>
        )}
      </div>
      {navOpen && (
        <NavCard
          locating={locating}
          me={me}
          picking={picking}
          ranked={ranked}
          destination={destination}
          steps={steps}
          walking={!!walk}
          walked={walked}
          searchTerm={navTerm}
          hasRoads={grid.hasRoads}
          stockOf={(id) => stockByKanban.get(id)}
          skipped={skipped}
          kanbanName={(id) => (layout.kanbans.find((k) => k.id === id) || layout.areas.find((a) => a.id === id))?.name || ""}
          title={targetArea ? "Rota até a estação" : null}
          onPickPosition={() => setPicking((p) => !p)}
          onChooseDestination={(id) => setDestId(id)}
          onStart={startWalk}
          onStop={() => setWalk(null)}
          onClose={closeNav}
        />
      )}
      {tool === "area" && !viewOnly && (
        <AreaPresetCard
          preset={areaPreset}
          onChoose={(next) => {
            setAreaPreset(next ? { angle: areaPreset?.angle || 0, ...next } : null);
            draftRef.current = [];
            setDraft([]);
            clearPreviewRef.current();
          }}
          onRotate={rotatePreset}
          onClose={() => chooseTool("select")}
        />
      )}
      {hallOpen && !viewOnly && <HallSizeCard layout={layout} onApply={applyHall} onClose={() => setHallOpen(false)} />}
      {inventoryOpen && (
        <InventoryDrawer
          layout={layout}
          factory={factory}
          activeId={store.activeId}
          viewOnly={viewOnly}
          onClose={() => setInventoryOpen(false)}
          onAddItem={addItem}
          onRemoveItem={removeItem}
          onExportBackup={exportBackup}
          onImportBackup={importBackup}
          onDemoAreas={addDemoAreas}
          onDemoContents={applyDemoContents}
          onDemoStock={applyDemoStock}
          onOpenKanban={(id, slotId, buildingId = store.activeId) => {
            setInventoryOpen(false);
            if (buildingId !== store.activeId) return onGoToBox?.({ buildingId, kanbanId: id, slotId });
            openKanban(id, slotId);
          }}
        />
      )}
      {inspected && (
        <KanbanModal
          inspected={inspected}
          viewOnly={viewOnly}
          selectedSlotId={selectedSlotId}
          focusedSlotId={focusedSlotId}
          onClose={closeKanban}
          onSelectSlot={setSelectedSlotId}
          onUpdateSlot={updateSlot}
        />
      )}
      {devToggle}
    </div>
  );
}
