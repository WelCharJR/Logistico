import { useEffect, useRef } from "react";
import * as THREE from "three";
import { paintBins } from "./buildKanban.js";
import { disposeTree } from "../core/theme.js";
import { disposeFadeClones, setRackOpacity } from "../core/occlusion.js";
import { createStage } from "./createStage.js";
import { createDrawnLayer } from "./drawnLayer.js";
import { createIntro } from "./introAnimation.js";
import { createCameraRig } from "./cameraRig.js";
import { createPicking } from "./picking.js";
import { attachPointerInput } from "./pointerInput.js";
import { createSearchFocus } from "./searchFocus.js";
import { createDrawLoop } from "./drawLoop.js";

// Cena Three.js do hangar: câmera, luzes, galpão, kanbans, áreas, caminhos e mouse.
// Só é recriada quando muda a posição dos kanbans, as áreas ou os caminhos (mesmas dependências de antes).
// As partes ficam em arquivos próprios (createStage, drawnLayer, introAnimation, cameraRig, picking,
// pointerInput, searchFocus, drawLoop); aqui ficam os refs, os efeitos de sincronização e a limpeza.
export { DEFAULT_VIEW, hallScale, overviewFor } from "./createStage.js";

export function useHangarScene({
  canvas,
  layout,
  kanbanPositions,
  selectedId = null,
  showStructure,
  showGrid,
  refs,
  setters,
}) {
  const { layerRefs, clearPreviewRef, viewRef } = refs;

  // Sempre o layout mais recente (a cena não é recriada ao adicionar ou editar itens).
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const slotGroupsRef = useRef([]);
  // Recolore as caixas quando o conteúdo muda (cadastro, remoção, quantidade, conferência), sem recriar a cena.
  const slotKeys = layout.kanbans.map((k) => k.id + ":" + k.slots.map((s) => (s.code ? [s.code, s.qty, s.min, s.capacity, s.checkedAt].join(",") : "")).join(";"));
  const slotsKey = slotKeys.join("|");
  // Só repinta os kanbans que mudaram (digitar um código mexe em um só; com muitos kanbans,
  // repintar todos a cada letra travava).
  const paintedRef = useRef(new Map());
  useEffect(() => {
    const changed = new Set();
    layoutRef.current.kanbans.forEach((k, i) => {
      if (paintedRef.current.get(k.id) === slotKeys[i]) return;
      paintedRef.current.set(k.id, slotKeys[i]);
      changed.add(k.id);
    });
    if (changed.size) paintBins(slotGroupsRef.current.filter((b) => changed.has(b.userData.kanbanId)), layoutRef.current.kanbans);
  }, [slotsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // A cena só é recriada quando entram/saem kanbans ou muda o tamanho do hangar. Mover/girar um
  // kanban e editar áreas/caminhos atualiza só o que mudou (recriar tudo dava uma travada).
  const sceneApiRef = useRef(null);
  const kanbanIds = layout.kanbans.map((k) => k.id).join("|");
  useEffect(() => {
    sceneApiRef.current?.placeKanbans(layout.kanbans);
  }, [kanbanPositions]); // eslint-disable-line react-hooks/exhaustive-deps
  // Área selecionada: linhas de abastecimento dos kanbans que têm os materiais dela.
  useEffect(() => {
    sceneApiRef.current?.showSupply(selectedId);
  }, [selectedId, slotsKey, layout.areas, kanbanPositions]); // eslint-disable-line react-hooks/exhaustive-deps
  // slotsKey também: uma caixa que acaba pode deixar uma estação "aguardando material".
  useEffect(() => {
    sceneApiRef.current?.syncDrawn(layout.areas, layout.paths);
  }, [layout.areas, layout.paths, slotsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // portões e docas também mudam a casca do galpão: recriam a cena
  const hallKey = [layout.hall?.width, layout.hall?.depth, layout.gates?.start, layout.gates?.end, layout.docks].join("x");
  useEffect(() => {
    const host = canvas.current;
    // deps: os refs e setters do app, com os mesmos nomes, mais o layout mais recente.
    const deps = { ...refs, ...setters, layoutRef };
    const stage = createStage(host, layoutRef.current, { showStructure, showGrid }); // o layout mais recente
    const { scene, camera, renderer, kanbanMeshes, lifts, racks, state } = stage;
    layerRefs.current = stage.layers;
    slotGroupsRef.current = stage.slotGroups;
    const drawn = createDrawnLayer(stage, deps);
    const intro = createIntro(stage);
    const rig = createCameraRig(stage, deps);
    const { controls } = rig;
    sceneApiRef.current = {
      showSupply: drawn.showSupply,
      syncDrawn: drawn.sync,
      // mover/girar kanban: só reposiciona a estante (a que está sendo arrastada fica com o mouse)
      placeKanbans: (kanbans) =>
        kanbans.forEach((k) => {
          const m = kanbanMeshes.get(k.id);
          if (!m || controls.dragging === k.id) return;
          m.rotation.y = THREE.MathUtils.degToRad(k.rotation || 0);
          if (lifts.get(k.id)?.slide) return; // voltando deslizando: a animação termina no lugar salvo
          m.position.set(k.x, m.position.y, k.z); // a altura é da animação de pegar/soltar
        }),
    };
    const picking = createPicking(stage, deps);
    const { hoverFx } = picking;
    const detach = attachPointerInput(stage, { rig, picking }, deps);
    const search = createSearchFocus(stage, { rig, picking }, deps);
    const draw = createDrawLoop(stage, { drawn, intro, rig, picking, search }, deps);
    renderer.setAnimationLoop(draw);
    // Só em desenvolvimento: números do renderizador para medir desempenho (window.__hangar).
    if (import.meta.env?.DEV) window.__hangar = { renderer, scene, camera, stats: () => ({ ...renderer.info.render, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }), opened: () => hoverFx.opened()?.userData.slotId || null, hovered: () => state.hoveredSlot ? state.hoveredSlot.userData.kanbanId + ' ' + state.hoveredSlot.userData.slotId + (state.hoveredSlot.userData.pullDirection < 0 ? ' (verso)' : '') : null };
    const resize = () => {
      camera.aspect = host.clientWidth / host.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
    };
    window.addEventListener("resize", resize);
    return () => {
      if (!viewRef.current?.reset) viewRef.current = { angle: controls.angle, radius: controls.radius, x: controls.target.x, z: controls.target.z };
      renderer.setAnimationLoop(null);
      detach();
      picking.dispose();
      draw.dispose();
      window.removeEventListener("resize", resize);
      picking.preview.clear();
      clearPreviewRef.current = () => {};
      sceneApiRef.current = null;
      drawn.dispose();
      stage.dayNight.dispose();
      stage.dragFx.dispose();
      search.dispose();
      racks.forEach((g) => {
        setRackOpacity(g, 1);
        disposeFadeClones(g);
      });
      disposeTree(scene);
      renderer.forceContextLoss(); // troca de tela frequente: não acumular contextos WebGL
      renderer.dispose();
      host.removeChild(renderer.domElement);
    };
  }, [kanbanIds, hallKey]); // eslint-disable-line react-hooks/exhaustive-deps
}
