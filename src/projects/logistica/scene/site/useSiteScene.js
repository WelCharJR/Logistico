import { useEffect, useRef } from "react";
import * as THREE from "three";
import { siteBounds } from "../../domain/factory/site.js";
import { createSiteStage } from "./siteStage.js";
import { createSiteLayer } from "./createSiteLayer.js";
import { attachSitePointer } from "./sitePointer.js";

// Cena do pátio com o próprio palco: renderizador, luzes, câmera e mouse/teclado sobre a camada
// do pátio. A cena é montada uma vez; mudanças na fábrica passam por layer.sync (só refaz o que mudou).
// refs (opcional): viewRef guarda a câmera entre montagens ({ angle, radius, x, z }); frameRef
// recebe a função que enquadra o pátio inteiro (suave). Prédio novo também reenquadra.
// setters: setSelectedBuilding(id|null), onMove(id, pose), onRotate(id, deg, free), onEnter(id).
export function useSiteScene({ canvas, factory, selectedId = null, refs = {}, setters = {} }) {
  const factoryRef = useRef(factory);
  factoryRef.current = factory;
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const settersRef = useRef(setters);
  settersRef.current = setters;
  const apiRef = useRef(null);

  useEffect(() => {
    apiRef.current?.sync(factory);
  }, [factory]);

  useEffect(() => {
    apiRef.current?.layer.setSelected(selectedId);
  }, [selectedId]);

  useEffect(() => {
    const host = canvas.current;
    if (!host) return undefined;
    const viewRef = refs.viewRef;
    const stage = createSiteStage(host, siteBounds(factoryRef.current));
    const { scene, camera, renderer, controls } = stage;
    const saved = viewRef?.current;
    if (saved && !saved.reset) {
      Object.assign(controls, { angle: saved.angle, angleGoal: saved.angle, radius: saved.radius, radiusGoal: saved.radius });
      controls.target.set(saved.x, 0, saved.z);
      controls.targetGoal.copy(controls.target);
    }
    const layer = createSiteLayer(scene, factoryRef.current);
    layer.setSelected(selectedRef.current);

    let known = new Set(factoryRef.current.buildings.map((b) => b.id));
    const frameAll = () => stage.frame(layer.bounds(), { snap: false });
    const sync = (next) => {
      layer.sync(next);
      stage.fitBounds(layer.bounds());
      const ids = new Set(next.buildings.map((b) => b.id));
      if ([...ids].some((id) => !known.has(id))) frameAll(); // hangar novo: mostra onde ele caiu
      known = ids;
    };
    if (refs.frameRef) refs.frameRef.current = frameAll;
    apiRef.current = { layer, sync };
    // Proxy dos setters: sempre os mais recentes (a cena não é recriada quando o app troca as funções).
    const setterProxy = new Proxy({}, { get: (_, name) => settersRef.current?.[name] });
    let resyncFrame = 0;
    const detach = attachSitePointer(stage, layer, {
      getFactory: () => factoryRef.current,
      getSelected: () => selectedRef.current,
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
    renderer.setAnimationLoop((time) => {
      timer.update(time);
      stage.updateCamera(Math.min(0.1, timer.getDelta()));
      layer.update(camera, renderer.getSize(size).y);
      renderer.render(scene, camera);
      // info.autoReset (padrão): zera no início de cada render(); lido logo depois, é o quadro inteiro.
      last.calls = renderer.info.render.calls;
      last.triangles = renderer.info.render.triangles;
    });
    if (import.meta.env?.DEV) window.__site = { renderer, scene, camera, layer, stats: () => ({ ...last }) };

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
      layer.dispose();
      stage.dispose();
      if (import.meta.env?.DEV && window.__site?.renderer === renderer) delete window.__site;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
