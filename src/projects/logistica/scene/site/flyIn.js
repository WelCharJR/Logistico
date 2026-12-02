import { easeInOut, shortestAngle } from "../core/cameraFlight.js";
import { entryPoint } from "../../domain/factory/pose.js";

// Voos da câmera do pátio na entrada e na saída de um hangar (900 ms, mesmo ease-in-out da
// cameraFlight e de --ease-in-out). O voo assume a câmera do palco: a cada quadro o laço do pátio
// chama stage.flight.update(agora) antes de updateCamera (valor e meta iguais: sem amortecer).
export const SITE_FLIGHT_MS = 900;
export const ENTRY_RADIUS = 18;

const viewOf = (controls) => ({ angle: controls.angle, radius: controls.radius, x: controls.target.x, z: controls.target.z });

// Vista do lado de fora da abertura mais perto da câmera, olhando para dentro (coordenadas do pátio).
export function entryView(building, cameraWorld) {
  const e = entryPoint(building, cameraWorld);
  return { x: e.x, z: e.z, angle: e.facing, radius: ENTRY_RADIUS };
}

// Voo genérico do pátio: from/to são vistas { angle, radius, x, z }; o telhado do prédio `id` vai de
// roofFrom a roofTo. onDone(vista final) no fim. Devolve o voo (com cancel()).
export function flySite(stage, layer, { id, from, to, roofFrom, roofTo, onDone }) {
  const { controls } = stage;
  const target = { ...to, angle: shortestAngle(from.angle, to.angle) };
  let start = null;
  const set = (view) => {
    Object.assign(controls, { angle: view.angle, angleGoal: view.angle, radius: view.radius, radiusGoal: view.radius });
    controls.target.set(view.x, 0, view.z);
    controls.targetGoal.copy(controls.target);
  };
  const flight = {
    update(now) {
      if (start === null) start = now; // o relógio começa no primeiro quadro desenhado
      const raw = Math.min(1, (now - start) / SITE_FLIGHT_MS);
      const e = easeInOut(raw);
      const lerp = (a, b) => a + (b - a) * e;
      set({ angle: lerp(from.angle, target.angle), radius: lerp(from.radius, target.radius), x: lerp(from.x, target.x), z: lerp(from.z, target.z) });
      layer.setRoofOpacity(id, lerp(roofFrom, roofTo));
      if (raw < 1) return;
      stage.flight = null;
      onDone?.({ ...to });
    },
    cancel() {
      if (stage.flight === flight) stage.flight = null;
    },
  };
  set(from);
  layer.setRoofOpacity(id, roofFrom);
  stage.flight = flight;
  return flight;
}

// Entrada: do ponto atual até a abertura mais perto (raio 18, voltada para dentro), telhado de 1 a 0.
// onDone(vista no pátio) no fim.
export function flyIn(stage, layer, building, { onDone } = {}) {
  const from = viewOf(stage.controls);
  const to = entryView(building, { x: stage.camera.position.x, z: stage.camera.position.z });
  return flySite(stage, layer, { id: building.id, from, to, roofFrom: 1, roofTo: 0, onDone });
}

// Saída: da abertura (from) de volta à vista anterior do pátio (to), telhado de 0 a 1.
export function flyOut(stage, layer, building, from, to, { onDone } = {}) {
  return flySite(stage, layer, { id: building.id, from, to, roofFrom: 0, roofTo: 1, onDone });
}
