import * as THREE from "three";
import { disposeTree } from "../core/theme.js";
import { buildAreaMesh, buildPath } from "./buildDrawn.js";
import { buildAreaDecor } from "./buildAreaDecor.js";
import { buildStationModel, createTimelapse } from "./buildStation.js";
import { applyPose, buildWorkers, workerPose } from "./buildWorkers.js";
import { buildSupply } from "./buildSupply.js";
import { buildFlow } from "./buildFlow.js";
import { stageChangePhases, sweepProgress, timelapsePhases } from "../motion/stageSweep.js";
import { orientedRect, sanitizeArea } from "../../domain/hangar/stationLayout.js";
import { flowLinks, stationState, supplyLinks } from "../../domain/stations/stationStatus.js";

// Áreas e caminhos desenhados, varreduras de etapa, setas do fluxo e linhas de abastecimento.
// initial: false não desenha nada na criação (quem cria chama sync depois, por partes).
export function createDrawnLayer(stage, { layoutRef, timelapseRef, selectedRef }, { initial = true } = {}) {
  const { scene, kanbanMeshes, reducedMotion, drawnById, drawnMeshes } = stage;
  // Áreas e caminhos: cada um é refeito só quando os próprios dados mudam.
  // Área = piso colorido + faixa zebrada/nome/andon + estação (gabarito e peça), num grupo só:
  // clicar em qualquer parte seleciona a área.
  const blinking = new Set(); // luzes do andon que piscam (amarela/vermelha)
  const workers = new Set(); // operadores nas estações (animados no draw)
  let flow = null,
    flowKey = "";
  const removeDrawn = (id) => {
    const entry = drawnById.get(id);
    if (!entry) return;
    entry.root.traverse((o) => {
      blinking.delete(o);
      workers.delete(o);
    });
    scene.remove(entry.root);
    disposeTree(entry.root);
    drawnMeshes.splice(drawnMeshes.indexOf(entry.root), 1);
    drawnById.delete(id);
  };
  const putDrawn = (id, key, build) => {
    const current = drawnById.get(id);
    if (current && current.key === key) return;
    removeDrawn(id);
    const root = build();
    if (!root) return;
    root.traverse((o) => {
      if (o.userData.blink) blinking.add(o);
      if (o.userData.worker) workers.add(o);
    });
    scene.add(root);
    drawnMeshes.push(root);
    drawnById.set(id, { key, root });
  };
  // Varreduras da peça (plano de corte): o timelapse pedido pelo app (timelapseRef: { id, ms,
  // onTick, onDone }) e a troca curta de etapa quando o progresso cruza 34% ou 80%. Enquanto
  // varre, o modelo de verdade some e entra o modelo cortado; no fim, volta o de verdade.
  const sweeps = new Map(); // id da área -> { model, phases, start, request?, lastTick }
  const stationOf = (root) => root?.children.find((c) => c.userData.station);
  const endSweep = (id, finished) => {
    const sweep = sweeps.get(id);
    if (!sweep) return;
    scene.remove(sweep.model.group);
    sweep.model.dispose();
    const station = stationOf(drawnById.get("area:" + id)?.root);
    if (station) station.visible = true;
    sweeps.delete(id);
    if (finished) sweep.request?.onDone?.();
  };
  const startSweep = (area, phases, request = null) => {
    endSweep(area.id, false);
    const model = phases.length ? createTimelapse(area) : null;
    if (!model) return false;
    scene.add(model.group);
    sweeps.set(area.id, { model, phases, start: performance.now(), request, lastTick: 0 });
    return true;
  };
  let timelapseRequest = null;
  const updateSweeps = (time) => {
    const request = timelapseRef?.current || null;
    if (request !== timelapseRequest) {
      if (timelapseRequest && sweeps.get(timelapseRequest.id)?.request === timelapseRequest) endSweep(timelapseRequest.id, false);
      timelapseRequest = request;
      const area = request && layoutRef.current.areas.find((a) => a.id === request.id);
      const real = area && sanitizeArea(area).stage;
      if (request && !(area && startSweep(area, timelapsePhases(real, { ms: request.ms, reducedMotion }), request))) {
        timelapseRef.current = timelapseRequest = null;
        request.onDone?.();
      }
    }
    sweeps.forEach((sweep, id) => {
      const station = stationOf(drawnById.get("area:" + id)?.root); // a área pode ter sido refeita no meio
      if (station) station.visible = false;
      const { progress, done } = sweepProgress(sweep.phases, time - sweep.start);
      sweep.model.setProgress(progress);
      sweep.model.update(time, { reducedMotion });
      if (sweep.request && (time - sweep.lastTick > 100 || done)) {
        sweep.lastTick = time;
        sweep.request.onTick?.(progress);
      }
      if (done) endSweep(id, true);
    });
  };
  const syncDrawn = (areas, paths) => {
    const seen = new Set();
    const kanbans = layoutRef.current.kanbans;
    areas.forEach((area) => {
      const id = "area:" + area.id;
      seen.add(id);
      const a = sanitizeArea(area);
      const state = stationState(area, kanbans);
      const before = stationOf(drawnById.get(id)?.root)?.userData.station;
      // refaz a área só se mudar algo que aparece: forma, peça, etapa, nome, progresso ou andon
      putDrawn(id, JSON.stringify([a.points, a.type, a.aircraft, a.stage, a.name, Math.round(a.progress), state.status]), () => {
        const root = new THREE.Group();
        root.userData.id = area.id;
        root.userData.kind = "area";
        root.add(buildAreaMesh(area), buildAreaDecor(area, state));
        const station = buildStationModel(area);
        if (station) root.add(station, buildWorkers(area, state.status));
        return root;
      });
      // cruzou de etapa (ex.: esqueleto -> revestimento): varredura curta em vez de trocar seco
      const sameModel = before && before.type === a.type && before.aircraft === a.aircraft;
      if (!reducedMotion && sameModel && before.stage !== a.stage && !sweeps.get(area.id)?.request) startSweep(area, stageChangePhases(before.stage, a.stage));
    });
    paths.forEach((path) => {
      if (path.points.length < 2) return;
      const id = "path:" + path.id;
      seen.add(id);
      putDrawn(id, JSON.stringify(path), () => buildPath(path));
    });
    [...drawnById.keys()].filter((id) => !seen.has(id)).forEach(removeDrawn);
    // setas do fluxo da linha (fuselagem/asa/cauda -> montagem final)
    const links = flowLinks(areas);
    const key = JSON.stringify([links, links.flatMap((l) => [l.from, l.to]).map((lid) => areas.find((x) => x.id === lid)?.points)]);
    if (key !== flowKey) {
      flowKey = key;
      if (flow) {
        scene.remove(flow.group);
        flow.dispose();
      }
      flow = links.length ? buildFlow(areas, links, { reducedMotion }) : null;
      if (flow) scene.add(flow.group);
    }
  };
  if (initial) syncDrawn(layoutRef.current.areas, layoutRef.current.paths);
  const drawnRoot = (id) => drawnById.get("area:" + id)?.root;
  let supply = null;
  const showSupply = (id) => {
    if (supply) {
      scene.remove(supply.group);
      supply.dispose();
      supply = null;
    }
    const area = id && layoutRef.current.areas.find((a) => a.id === id);
    if (!area) return;
    const links = supplyLinks(area, layoutRef.current.kanbans);
    if (!links.length) return;
    const r = orientedRect(area.points);
    supply = buildSupply(links, {
      from: (kid) => kanbanMeshes.get(kid)?.position,
      to: { x: r.cx, z: r.cz },
      reducedMotion,
    });
    scene.add(supply.group);
  };
  showSupply(selectedRef?.current);

  return {
    sync: syncDrawn,
    rootOf: drawnRoot,
    stationOf,
    startSweep,
    // varreduras da peça (timelapse e troca de etapa)
    update: updateSweeps,
    // setas do fluxo e linhas de abastecimento
    updateLines: (time) => {
      flow?.update(time);
      supply?.update(time);
    },
    // operadores trabalhando e andon piscando
    animateStations: (time) => {
      if (workers.size) {
        const t = time / 1000;
        workers.forEach((w) => {
          const data = w.userData.worker;
          const busy = timelapseRequest && sweeps.get(timelapseRequest.id)?.request && w.parent?.parent === drawnRoot(timelapseRequest.id);
          w.visible = busy || data.staffed;
          if (w.visible) applyPose(w, workerPose(busy ? "work" : data.mode, t, data.seed, { reducedMotion }));
        });
      }
      if (blinking.size) {
        // andon piscando devagar (aceso/meio apagado), sem piscar se "reduzir movimento"
        const k = reducedMotion ? 1 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin((time / 1000) * Math.PI * 1.6));
        blinking.forEach((lamp) => (lamp.material.emissiveIntensity = 1.5 * k));
      }
    },
    showSupply,
    dispose: () => {
      if (flow) flow.dispose();
      if (supply) supply.dispose();
      [...sweeps.keys()].forEach((id) => endSweep(id, false));
    },
  };
}
