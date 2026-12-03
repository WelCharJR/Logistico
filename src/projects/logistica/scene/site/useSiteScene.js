import { useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { buildingBounds, siteBounds } from "../../domain/factory/site.js";
import { createSiteStage } from "./siteStage.js";
import { createSiteLayer } from "./createSiteLayer.js";
import { attachSitePointer } from "./sitePointer.js";
import { createRoadDraftMarks } from "./roadDraftMarks.js";
import { flyIn, flyOut } from "./flyIn.js";

// Cena do pátio com o próprio palco: renderizador, luzes, câmera e mouse/teclado sobre a camada
// do pátio. A cena é montada uma vez; mudanças na fábrica passam por layer.sync (só refaz o que mudou).
// refs (opcional): viewRef guarda a câmera entre montagens ({ angle, radius, x, z }); frameRef
// recebe a função que enquadra os prédios (suave; afastar a câmera ainda alcança o terreno todo).
// Prédio novo também reenquadra.
// flyRef recebe { enter(id, onDone), view() } (voo de entrada num hangar); returnRef, se tiver
// { id, to } ao montar, faz o voo de volta: da vista salva em viewRef (o portão) até `to`
// (null = o pátio enquadrado), com o telhado de 0 a 1.
// selectedId: prédio ou peça de terreno. roadDraft: rascunho da ferramenta de rua ({ points, width,
// closed }) ou null (ferramenta desligada); o trecho até o mouse é desenhado pela cena, sem React.
// setters: os do sitePointer (setSelectedBuilding, onMove, onRotate, onEnter, onRoadPoint,
// onRoadFinish, onMoveSurface, onRotateSurface).
export function useSiteScene({ canvas, factory, selectedId = null, roadDraft = null, showAlerts = false, refs = {}, setters = {} }) {
  const factoryRef = useRef(factory);
  factoryRef.current = factory;
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const settersRef = useRef(setters);
  settersRef.current = setters;
  const apiRef = useRef(null);
  const draftRef = useRef(roadDraft);
  draftRef.current = roadDraft;

  useEffect(() => {
    apiRef.current?.sync(factory);
  }, [factory]);

  useEffect(() => {
    apiRef.current?.layer.setSelected(selectedId);
  }, [selectedId]);

  useEffect(() => {
    apiRef.current?.drawDraft();
  }, [roadDraft]);

  const showAlertsRef = useRef(showAlerts);
  showAlertsRef.current = showAlerts;
  useEffect(() => {
    apiRef.current?.layer.setShowAlerts(showAlerts);
  }, [showAlerts]);

  // antes de pintar (com o primeiro quadro já desenhado): na volta do hangar, o pátio entra no
  // lugar da outra tela sem um quadro vazio no meio
  useLayoutEffect(() => {
    const host = canvas.current;
    if (!host) return undefined;
    const viewRef = refs.viewRef;
    const stage = createSiteStage(host, siteBounds(factoryRef.current), buildingBounds(factoryRef.current));
    const { scene, camera, renderer, controls } = stage;
    const framed = { angle: controls.angle, radius: controls.radius, x: controls.target.x, z: controls.target.z };
    const saved = viewRef?.current;
    if (saved && !saved.reset) {
      Object.assign(controls, { angle: saved.angle, angleGoal: saved.angle, radius: saved.radius, radiusGoal: saved.radius });
      controls.target.set(saved.x, 0, saved.z);
      controls.targetGoal.copy(controls.target);
    }
    const layer = createSiteLayer(scene, factoryRef.current, { showAlerts: showAlertsRef.current });
    layer.setSelected(selectedRef.current);

    let known = new Set(factoryRef.current.buildings.map((b) => b.id));
    const frameAll = () => stage.frame(layer.buildingBounds(), { snap: false });
    // rascunho da rua: pontos do app mais o trecho até o mouse (hover só vive aqui)
    const draftMarks = createRoadDraftMarks(layer.root);
    let hover = null;
    const drawDraft = () => {
      const d = draftRef.current;
      if (!d) hover = null;
      draftMarks.set(d ? { ...d, hover } : null);
    };
    const sync = (next) => {
      layer.sync(next);
      stage.fitBounds(layer.bounds(), layer.buildingBounds());
      const ids = new Set(next.buildings.map((b) => b.id));
      if ([...ids].some((id) => !known.has(id))) frameAll(); // hangar novo: mostra onde ele caiu
      known = ids;
    };
    if (refs.frameRef) refs.frameRef.current = frameAll;
    apiRef.current = { layer, sync, drawDraft };
    const buildingOf = (id) => factoryRef.current.buildings.find((b) => b.id === id);
    if (refs.flyRef) {
      refs.flyRef.current = {
        view: () => ({ angle: controls.angle, radius: controls.radius, x: controls.target.x, z: controls.target.z }),
        enter: (id, onDone) => buildingOf(id) && flyIn(stage, layer, buildingOf(id), { onDone }),
      };
    }
    const back = refs.returnRef?.current;
    if (back && buildingOf(back.id) && saved && !saved.reset) {
      // só esquece o pedido no fim do voo (o StrictMode monta duas vezes)
      flyOut(stage, layer, buildingOf(back.id), saved, back.to || framed, { onDone: () => (refs.returnRef.current = null) });
    }
    // Proxy dos setters: sempre os mais recentes (a cena não é recriada quando o app troca as funções).
    const setterProxy = new Proxy({}, { get: (_, name) => settersRef.current?.[name] });
    let resyncFrame = 0;
    const detach = attachSitePointer(stage, layer, {
      getFactory: () => factoryRef.current,
      getSelected: () => selectedRef.current,
      getTool: () => (draftRef.current ? "road" : null),
      onRoadHover: (pt) => {
        const next = pt ? [Math.round(pt.x) + 0, Math.round(pt.z) + 0] : null;
        if (next?.[0] === hover?.[0] && next?.[1] === hover?.[1]) return;
        hover = next;
        drawDraft();
      },
      setters: setterProxy,
      resync: () => {
        cancelAnimationFrame(resyncFrame);
        resyncFrame = requestAnimationFrame(() => layer.sync(factoryRef.current));
      },
    });

    // Quadro: câmera suavizada, selos e desenho; guarda os números do último quadro.
    const last = { calls: 0, triangles: 0 };
    const timer = new THREE.Timer();
    timer.connect(document);
    const size = new THREE.Vector2();
    const frame = (time) => {
      timer.update(time);
      stage.flight?.update(time);
      stage.updateCamera(Math.min(0.1, timer.getDelta()));
      layer.update(camera, renderer.getSize(size).y);
      renderer.render(scene, camera);
      // info.autoReset (padrão): zera no início de cada render(); lido logo depois, é o quadro inteiro.
      last.calls = renderer.info.render.calls;
      last.triangles = renderer.info.render.triangles;
    };
    renderer.setAnimationLoop(frame);
    frame(document.timeline?.currentTime ?? performance.now()); // relógio do quadro (o próximo rAF vem depois)
    if ((import.meta.env?.DEV || import.meta.env?.VITE_PERF === "1")) window.__site = { renderer, scene, camera, layer, stage, stats: () => ({ ...last }), factory: () => factoryRef.current };

    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => stage.resize()) : null;
    observer?.observe(host);
    window.addEventListener("resize", stage.resize);

    return () => {
      if (viewRef && !viewRef.current?.reset) viewRef.current = { angle: controls.angle, radius: controls.radius, x: controls.target.x, z: controls.target.z };
      cancelAnimationFrame(resyncFrame);
      renderer.setAnimationLoop(null);
      detach();
      observer?.disconnect();
      window.removeEventListener("resize", stage.resize);
      timer.dispose();
      apiRef.current = null;
      if (refs.frameRef) refs.frameRef.current = () => {};
      if (refs.flyRef) refs.flyRef.current = null;
      stage.flight?.cancel();
      // descarte fora do quadro da troca de tela (ele já está pesado: o hangar aparece nele)
      renderer.domElement.remove();
      setTimeout(() => {
        draftMarks.dispose();
        layer.dispose();
        stage.dispose();
      }, 0);
      if ((import.meta.env?.DEV || import.meta.env?.VITE_PERF === "1") && window.__site?.renderer === renderer) delete window.__site;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
