import * as THREE from "three";
import { createFlight } from "../core/cameraFlight.js";

// Controles da câmera (giro, distância e alvo com metas suavizadas), voo até um ponto e
// enquadramento do galpão. Também liga os botões de zoom e o "voar até" do app.
export function createCameraRig(stage, { viewRef, zoomRef, focusRef }) {
  const { host, camera, overviewView, maxRadius, reducedMotion } = stage;
  // { reset: true } pede para enquadrar o galpão inteiro em vez de manter a câmera anterior.
  const savedView = viewRef.current?.reset ? null : viewRef.current;
  viewRef.current = savedView;
  // Telas em pé (celular) precisam de mais distância para caber o galpão.
  const overview = (r) => (r === overviewView.radius && host.clientWidth < host.clientHeight ? r * 1.6 : r);
  const controls = {
    down: false,
    lastX: 0,
    lastY: 0,
    angle: savedView?.angle ?? 0.63,
    angleGoal: savedView?.angle ?? 0.63,
    radius: savedView?.radius ?? overview(overviewView.radius),
    radiusGoal: savedView?.radius ?? overview(overviewView.radius),
    target: new THREE.Vector3(savedView?.x ?? overviewView.x, 0, savedView?.z ?? overviewView.z),
    targetGoal: new THREE.Vector3(savedView?.x ?? overviewView.x, 0, savedView?.z ?? overviewView.z),
    dragging: null,
    flight: null, // voo em andamento (focusRef); interrompido por qualquer gesto do usuário
  };
  // Para o voo onde a câmera está agora: os gestos seguintes partem daí. O voo de saída (locked)
  // não para: no fim dele a tela troca para o pátio.
  const stopFlight = () => {
    if (!controls.flight || controls.flight.locked) return;
    controls.flight = null;
    controls.targetGoal.copy(controls.target);
    controls.angleGoal = controls.angle;
    controls.radiusGoal = controls.radius;
  };
  function cameraUpdate() {
    camera.position.set(
      controls.target.x + Math.sin(controls.angle) * controls.radius,
      controls.target.y + controls.radius * 0.9,
      controls.target.z + Math.cos(controls.angle) * controls.radius,
    );
    camera.lookAt(controls.target);
  }
  cameraUpdate();
  const view = () => ({ angle: controls.angle, radius: controls.radius, x: controls.target.x, z: controls.target.z });
  const fly = (to, { onDone = null, locked = false } = {}) => {
    const from = { ...view(), y: controls.target.y };
    controls.flight = createFlight(from, to, performance.now(), { reducedMotion });
    Object.assign(controls.flight, { onDone, locked });
    const end = controls.flight.to;
    controls.targetGoal.set(end.x, end.y, end.z);
    controls.angleGoal = end.angle;
    controls.radiusGoal = end.radius;
  };
  // Chegada pelo portão (voo de entrada): começa em `start` (vista local; vazio = onde está) e voa
  // até a vista padrão do galpão; com start.onArrive (caixa achada pela busca), ele decide o voo.
  const arrive = (start = {}) => {
    if (start.x !== undefined) {
      Object.assign(controls, { angle: start.angle, radius: start.radius });
      controls.target.set(start.x, 0, start.z);
    }
    if (start.onArrive) return start.onArrive();
    fly({ x: overviewView.x, z: overviewView.z, angle: overviewView.angle, radius: overview(overviewView.radius) });
  };
  // Saída: voa até `to` (vista local) sem deixar gesto interromper; onDone() no fim.
  const depart = (to, onDone) => fly({ ...to, y: 0 }, { onDone, locked: true });
  zoomRef.current = (amount) => {
    if (controls.flight?.locked) return;
    stopFlight();
    controls.radiusGoal = Math.max(9, Math.min(maxRadius, controls.radiusGoal + amount));
  };
  // y: altura do ponto mirado (0 = chão; a busca mira na prateleira da caixa).
  focusRef.current = (x, z, radius = 10, angle = 0.63, y = 0) => {
    if (controls.flight?.locked) return;
    fly({ x, z, y, angle, radius: y > 0 ? radius : overview(radius) });
  };
  return { controls, update: cameraUpdate, stop: stopFlight, overview, view, arrive, depart };
}
