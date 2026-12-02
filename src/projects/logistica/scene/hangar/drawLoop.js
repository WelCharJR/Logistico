import * as THREE from "three";
import { createPins } from "./buildPins.js";
import { applyLod, lodFor, lodState } from "./rackLod.js";
import { ORBIT } from "../core/orbitMomentum.js";
import { flightAt } from "../core/cameraFlight.js";
import { easeOut } from "../motion/hoverMotion.js";
import { liftY } from "../motion/liftMotion.js";
import { createNavigator } from "../nav/buildNavigator.js";
import { pointAlong } from "../nav/route.js";

// O quadro: anima tudo na ordem certa e desenha. Devolve draw(time) (com draw.dispose()).
// arriveRef: vista de chegada pedida pelo voo de entrada (consumida no quadro seguinte).
export function createDrawLoop(stage, { drawn, intro, rig, picking, search }, { openSlotRef, marksRef, navRef, dayModeRef, overlayRef, arriveRef }) {
  const { scene, camera, renderer, hall, dayNight, kanbanMeshes, racks, lifts, reducedMotion } = stage;
  const { controls } = rig;
  const { hoverFx, updateLabel, label } = picking;
  const pins = createPins(scene, kanbanMeshes, { reducedMotion });
  const navigator = createNavigator(scene, { reducedMotion });
  // Estado do GPS já desenhado (para só refazer a faixa quando a rota muda).
  let navRoute = null,
    navLastProgress = 0,
    navArrived = null;
  const lodPoint = new THREE.Vector3();
  // quanto mais kanbans, mais cedo as estantes simplificam (poucos kanbans: detalhe total sempre)
  const lodLimits = lodFor(stage.kanbanList.length);
  const labelWorldPosition = new THREE.Vector3();
  let labelBin = null;
  let labelShownAt = 0;
  const noMarks = new Set();
  const timer = new THREE.Timer();
  timer.connect(document);
  let frozen = false;
  // só para medir (desenvolvimento ou build com VITE_PERF=1): tempo do quadro sem o desenho da GPU
  // e do render() (window.__hangar.perf())
  const perf = stage.measure ? (stage.perf = { frames: 0, maxMs: 0, lastMs: 0, mountMs: 0, list: [], renderMax: 0, renders: [] }) : null;
  const lodRack = (g, time) => {
    const d = camera.position.distanceTo(lodPoint.set(g.position.x, 2, g.position.z));
    let next = lodState(g.userData.lod, d, lodLimits);
    // mouse em cima ou caixa aberta: segura a versão de perto
    const opened = hoverFx.opened();
    if ((g.userData.nearUntil || 0) > time || (opened && opened.userData.kanbanId === g.userData.id)) next = { near: true, contents: next.contents };
    const prev = g.userData.lod;
    if (!prev || prev.near !== next.near || prev.contents !== next.contents) applyLod(g, next);
  };
  const prepare = (g) => (g.updateMatrixWorld(), lodRack(g, performance.now()));
  const draw = (time) => {
    const t0 = perf && performance.now();
    // gaveta/janela por cima: desenha um último quadro e congela (o fundo desfocado não muda,
    // e o navegador não precisa desfocar a tela inteira a cada quadro)
    if (overlayRef?.current) {
      if (frozen) return;
      frozen = true;
    } else if (frozen) {
      frozen = false;
      timer.update(time); // descarta o tempo parado (sem pulo nas animações)
    }
    timer.update(time);
    // estantes que faltam, dentro do orçamento do quadro (já com o nível de detalhe certo: a versão
    // fundida de longe também pesa e entra na conta)
    stage.builder.step(undefined, prepare);
    const arrival = arriveRef?.current;
    if (arrival) {
      arriveRef.current = null;
      rig.arrive(arrival);
    }
    hoverFx.update(time);
    stage.props.update(time);
    const request = openSlotRef?.current;
    if (request) {
      // estante ainda na fila de montagem: o pedido espera (ela passa na frente das outras)
      if (search.openFromSearch(request, time) !== "wait") openSlotRef.current = null;
    }
    // Etiqueta: a caixa sob o mouse tem prioridade; senão, a caixa aberta.
    const shown = stage.state.hoveredSlot || hoverFx.opened();
    if (shown !== labelBin) { labelBin = shown; labelShownAt = time; }
    updateLabel(shown);
    if (shown) {
      shown.localToWorld(labelWorldPosition.set(0, 1.0, 0.55)); // acima da caixa, sem cobri-la
      label.sprite.position.copy(labelWorldPosition);
      // aparece rápido e quase no tamanho final: troca de caixa sob o mouse é muito frequente
      const pop = reducedMotion ? 1 : easeOut(Math.min(1, (time - labelShownAt) / 150));
      // Tamanho acompanha a distância: de perto a etiqueta não cobre as caixas vizinhas.
      const near = Math.min(1.25, Math.max(0.42, camera.position.distanceTo(labelWorldPosition) / 22));
      const s = near * (0.95 + 0.05 * pop);
      label.sprite.scale.set(3.2 * s, 0.9 * s, 1);
      label.material.opacity = pop;
    }
    const damping = 1 - Math.exp(-ORBIT.damping * timer.getDelta());
    if (controls.flight) {
      const view = flightAt(controls.flight, time);
      controls.target.set(view.x, view.y, view.z);
      controls.angle = view.angle;
      controls.radius = view.radius;
      if (view.done) {
        const { onDone } = controls.flight;
        controls.flight = null;
        onDone?.();
      }
    } else {
      controls.target.lerp(controls.targetGoal, damping);
      controls.angle += (controls.angleGoal - controls.angle) * damping;
      controls.radius += (controls.radiusGoal - controls.radius) * damping;
    }
    rig.update();
    camera.updateMatrixWorld();
    racks.forEach((g) => g.updateMatrixWorld());
    // nível de detalhe: estantes longe da câmera viram a versão fundida (sem as peças de dentro)
    racks.forEach((g) => lodRack(g, time));
    search.syncGlows();
    search.updateGlows(time);
    search.updateOcclusion(damping);
    hall.update(camera, damping);
    stage.site?.update(camera, renderer.domElement.clientHeight); // selos do pátio: tamanho fixo e somem de longe
    pins.update(time, marksRef?.current || noMarks, camera);
    const nav = navRef?.current;
    if (nav) {
      if (nav.route !== navRoute) {
        navRoute = nav.route;
        navigator.setRoute(nav.segments || (navRoute ? [{ onRoad: false, points: navRoute }] : null), time);
      }
      let pose = nav.me;
      if (nav.walk && navRoute) {
        // Caminhada: o ponto "você" percorre a rota; o app recebe o progresso e a chegada.
        const walked = Math.max(0, ((time - nav.walk.startedAt) / 1000) * nav.walk.speed);
        pose = pointAlong(navRoute, walked);
        if (time - navLastProgress > 120 || pose.done) {
          navLastProgress = time;
          nav.onProgress?.(walked);
        }
        if (pose.done && navArrived !== nav.walk) {
          navArrived = nav.walk;
          nav.onArrive?.();
        }
      } else if (pose && navRoute?.length > 1) {
        pose = { ...pose, heading: Math.atan2(navRoute[1].x - navRoute[0].x, navRoute[1].z - navRoute[0].z) };
      }
      navigator.setMe(pose);
    }
    navigator.update(time, camera);
    drawn.updateLines(time);
    dayNight.update(Math.min(0.1, timer.getDelta()), dayModeRef?.current || "day");
    drawn.update(time);
    intro.update(time);
    lifts.forEach((state, id) => {
      const m = kanbanMeshes.get(id);
      if (!m) return lifts.delete(id);
      m.position.y = liftY(state, time);
      if (state.slide) {
        const t = easeOut(Math.min(1, (time - state.start) / 220));
        m.position.x = state.slide.from.x + (state.slide.to.x - state.slide.from.x) * t;
        m.position.z = state.slide.from.z + (state.slide.to.z - state.slide.from.z) * t;
      }
      if (state.kind === "down" && m.position.y === 0 && time > state.start) lifts.delete(id);
    });
    drawn.animateStations(time);
    if (perf) {
      perf.lastMs = performance.now() - t0;
      perf.maxMs = Math.max(perf.maxMs, perf.lastMs);
      if (!perf.frames++) perf.firstAt = t0;
      if (perf.list.length < 80) perf.list.push(+perf.lastMs.toFixed(1));
    }
    const r0 = perf && performance.now();
    renderer.render(scene, camera);
    if (perf) {
      const ms = performance.now() - r0;
      perf.renderMax = Math.max(perf.renderMax, ms);
      if (perf.renders.length < 80) perf.renders.push(+ms.toFixed(1));
      perf.frameEnd = performance.now();
    }
  };
  draw.prepare = prepare; // estante nova montada com a tela escondida (useHangarScene)
  draw.dispose = () => {
    navigator.dispose();
    timer.dispose();
  };
  return draw;
}
