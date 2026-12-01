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
  // Para o voo onde a câmera está agora: os gestos seguintes partem daí.
  const stopFlight = () => {
    if (!controls.flight) return;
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
  zoomRef.current = (amount) => {
    stopFlight();
    controls.radiusGoal = Math.max(9, Math.min(maxRadius, controls.radiusGoal + amount));
  };
  // y: altura do ponto mirado (0 = chão; a busca mira na prateleira da caixa).
  focusRef.current = (x, z, radius = 10, angle = 0.63, y = 0) => {
    const from = { x: controls.target.x, z: controls.target.z, y: controls.target.y, angle: controls.angle, radius: controls.radius };
    controls.flight = createFlight(from, { x, z, y, angle, radius: y > 0 ? radius : overview(radius) }, performance.now(), { reducedMotion });
    const to = controls.flight.to;
    controls.targetGoal.set(to.x, to.y, to.z);
    controls.angleGoal = to.angle;
    controls.radiusGoal = to.radius;
  };
  return { controls, update: cameraUpdate, stop: stopFlight, overview };
}
