import * as THREE from "three";
import { COLORS } from "../core/theme.js";
import { ORBIT } from "../core/orbitMomentum.js";
import { SITE } from "../../domain/factory/site.js";

// Palco do pátio: renderizador, cena, câmera, luzes com sombra cobrindo o terreno e uma câmera
// que gira em volta de um alvo (mesmo giro, embalo e altura da câmera do hangar).
const SUN_DIR = new THREE.Vector3(-0.45, 0.78, 0.5).normalize();
const START_ANGLE = 0.63;

export const spanOf = (b) => Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
// Distância que enquadra os prédios (o terreno menos a margem, com uma folga), câmera a ~42° e abertura de 30°.
export const frameRadius = (bounds, aspect = 16 / 10) => Math.max(40, spanOf(bounds) - 2 * SITE.margin + 30) * (aspect < 1 ? 2.2 : 1.35);

export function createSiteStage(host, bounds) {
  const width = Math.max(1, host.clientWidth);
  const height = Math.max(1, host.clientHeight);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.sky);
  scene.fog = new THREE.Fog(COLORS.sky, 400, 900);
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.5, 3000);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.cursor = "grab";
  renderer.domElement.style.touchAction = "none";

  const hemi = new THREE.HemisphereLight(0xffffff, 0xb9c9a8, 1.9);
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 3;
  const fill = new THREE.DirectionalLight(0xdfe7ff, 0.6);
  fill.position.set(30, 18, -10);
  scene.add(hemi, sun, sun.target, fill);

  // Sombra e névoa acompanham o terreno (que cresce para caber todos os prédios).
  const fitBounds = (b) => {
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    const half = Math.hypot(b.maxX - b.minX, b.maxZ - b.minZ) / 2 + 6;
    sun.target.position.set(cx, 0, cz);
    sun.position.copy(SUN_DIR).multiplyScalar(half * 2).add(sun.target.position);
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: half * 4 });
    sun.shadow.camera.updateProjectionMatrix();
    const reach = frameRadius(b) * 1.35;
    scene.fog.near = reach * 1.6;
    scene.fog.far = reach * 4;
    camera.far = Math.max(1000, reach * 6);
    controls.maxRadius = Math.max(frameRadius(b, camera.aspect) * 2, 200); // afastar acompanha o terreno
    camera.updateProjectionMatrix();
  };

  // Câmera: alvo no chão, giro (angle) e distância (radius) com metas suavizadas a cada quadro.
  const controls = {
    angle: START_ANGLE,
    angleGoal: START_ANGLE,
    radius: 100,
    radiusGoal: 100,
    minRadius: 30,
    maxRadius: 600,
    target: new THREE.Vector3(),
    targetGoal: new THREE.Vector3(),
  };
  const frame = (b, { snap = true } = {}) => {
    const r = frameRadius(b, camera.aspect);
    controls.targetGoal.set((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
    controls.radiusGoal = r;
    if (!snap) return;
    controls.target.copy(controls.targetGoal);
    controls.radius = r;
  };
  const placeCamera = () => {
    camera.position.set(
      controls.target.x + Math.sin(controls.angle) * controls.radius,
      controls.radius * 0.9,
      controls.target.z + Math.cos(controls.angle) * controls.radius,
    );
    camera.lookAt(controls.target);
  };
  const updateCamera = (dt) => {
    const k = 1 - Math.exp(-ORBIT.damping * dt);
    controls.target.lerp(controls.targetGoal, k);
    controls.angle += (controls.angleGoal - controls.angle) * k;
    controls.radius += (controls.radiusGoal - controls.radius) * k;
    placeCamera();
  };
  const zoom = (factor) => {
    controls.radiusGoal = THREE.MathUtils.clamp(controls.radiusGoal * factor, controls.minRadius, controls.maxRadius);
  };

  fitBounds(bounds);
  frame(bounds);
  placeCamera();

  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  return {
    scene,
    camera,
    renderer,
    lights: { hemi, sun, fill },
    controls,
    fitBounds,
    frame,
    updateCamera,
    zoom,
    resize,
    reducedMotion: typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    dispose() {
      renderer.setAnimationLoop(null);
      sun.shadow.map?.dispose();
      renderer.forceContextLoss(); // troca de tela frequente: não acumular contextos WebGL
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
