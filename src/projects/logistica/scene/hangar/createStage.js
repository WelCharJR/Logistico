import * as THREE from "three";
import { buildHall } from "./buildHall.js";
import { createKanbanBuilder } from "./kanbanBuilder.js";
import { buildProps } from "./buildProps.js";
import { createDragFx } from "./buildDragFx.js";
import { CONTENTS_LAYER } from "./binModel.js";
import { COLORS } from "../core/theme.js";
import { createDayNight } from "../core/dayNight.js";
import { createSiteBackdrop } from "./siteBackdrop.js";
import { HALL_DEFAULT, hallBounds } from "../../domain/hangar/hallSize.js";

export const DEFAULT_VIEW = { x: 1, z: -7, radius: 52, angle: 0.63 };

// Quanto o galpão é maior que o padrão: usado para afastar a câmera e escalar névoa e sombra.
export const hallScale = (hall) => {
  const { width, depth } = hallBounds(hall);
  return Math.max(1, width / HALL_DEFAULT.width, depth / HALL_DEFAULT.depth);
};
// Vista de abertura: afasta com o tamanho e um pouco mais com a altura (paredes do fundo mais
// altas que 8,5 m entram inteiras no quadro): +2 % do raio por metro acima de 8,5 m.
export const overviewFor = (hall) => {
  const k = hallScale(hall);
  const tall = 1 + Math.max(0, hallBounds(hall).height - HALL_DEFAULT.height) * 0.02;
  return { ...DEFAULT_VIEW, z: DEFAULT_VIEW.z * k, radius: DEFAULT_VIEW.radius * k * tall };
};

// Palco da cena: renderizador, cena, câmera, luzes, grade, camadas, galpão, enfeites, dia e noite
// e as estantes. Devolve tudo o que as partes da cena compartilham; o que muda durante o uso
// (caixa sob o mouse etc.) fica em stage.state.
// site = { factory, activeId }: o pátio em volta (gramado e outros prédios) com a pose inversa do
// hangar ativo, que continua na origem; nesse caso o terreno grande do hangar não é montado.
// Galpão e enfeites são montados na hora; as estantes, por partes (stage.builder.step() a cada
// quadro, 8 ms), sempre com o layout mais recente (getKanbans).
// later (montagem escondida, antes da entrada): o pátio em volta e os enfeites viram tarefas do
// builder, para o quadro do clique ficar curto. site.getFactory dá a fábrica mais recente.
export function createStage(host, layout, { showStructure, showGrid, site: siteOpts = null, getKanbans = () => layout.kanbans, later = false }) {
  const bounds = hallBounds(layout.hall, { gates: layout.gates, docks: layout.docks });
  const k = hallScale(layout.hall);
  const overviewView = overviewFor(layout.hall);
  const maxRadius = 100 * k;
  const scene = new THREE.Scene();
  const previewGroup = new THREE.Group();
  scene.add(previewGroup);
  scene.background = new THREE.Color(COLORS.sky);
  scene.fog = new THREE.Fog(COLORS.sky, 110 * k, 230 * k);
  // Câmera com abertura pequena: perspectiva quase isométrica, como uma maquete.
  const camera = new THREE.PerspectiveCamera(30, host.clientWidth / host.clientHeight, 0.5, 400 * k);
  camera.layers.enable(CONTENTS_LAYER); // peças dentro das caixas (fora do raycast)
  const r0 = performance.now();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  const rendererMs = performance.now() - r0; // medir: criar o contexto espera o processo da GPU
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(host.clientWidth, host.clientHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true; // timelapse da montagem corta a peça com planos
  host.appendChild(renderer.domElement);

  // Luz do céu + sol com sombra suave + luz de preenchimento sem sombra.
  const hemi = new THREE.HemisphereLight(0xffffff, 0xc4cee0, 1.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(-22 * k, 38 * k, 26 * k);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -bounds.width / 2 - 18, right: bounds.width / 2 + 18, top: bounds.depth / 2 + 18, bottom: -bounds.depth / 2 - 18, near: 1, far: 140 * k });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 4;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe7ff, 0.7);
  fill.position.set(30, 18, -10);
  scene.add(fill);

  const gridLayer = new THREE.Group();
  scene.add(gridLayer);
  const grid = new THREE.GridHelper(bounds.width, bounds.width, "#b6c3db", "#d9e0ec");
  grid.scale.z = bounds.depth / bounds.width;
  grid.position.y = 0.008;
  grid.material.transparent = true;
  grid.material.opacity = 0.7;
  grid.material.depthWrite = false;
  gridLayer.add(grid);
  const structureLayer = new THREE.Group();
  structureLayer.visible = showStructure;
  scene.add(structureLayer);
  gridLayer.visible = showGrid;
  const layers = { structure: structureLayer, grid: gridLayer };
  const hall = buildHall(scene, structureLayer, bounds, { ground: !siteOpts });
  const makeSite = () => (stage.site = createSiteBackdrop(scene, siteOpts.getFactory?.() ?? siteOpts.factory, siteOpts.activeId));
  const hasMatchMedia = typeof window.matchMedia === "function";
  const media = (query) => hasMatchMedia && window.matchMedia(query).matches;
  const reducedMotion = media("(prefers-reduced-motion: reduce)");
  const makeProps = () => {
    stage.props = buildProps(scene, { reducedMotion, bounds });
    structureLayer.add(stage.props.group); // enfeites somem junto com a estrutura
  };
  const dayNight = createDayNight({ scene, renderer, sun, hemi, fill, bounds, k, structureLayer, reducedMotion });
  const kanbanMeshes = new Map(); // só as estantes já montadas
  const slotGroups = [];
  const dragFx = createDragFx(scene);
  // Esmaecimento e nível de detalhe percorrem as estantes (montadas) a cada quadro.
  const racks = [];
  // Kanbans do hangar quando o palco foi criado (posição e id): abertura, pinos e nível de detalhe.
  const kanbanList = layout.kanbans.map(({ id, x, z }) => ({ id, x, z }));

  const stage = {
    host,
    // números de desempenho (window.__hangar): em desenvolvimento ou no build com VITE_PERF=1
    measure: !!(import.meta.env?.DEV || import.meta.env?.VITE_PERF === "1"),
    rendererMs,
    scene,
    camera,
    renderer,
    bounds,
    k,
    overviewView,
    maxRadius,
    layers,
    hall,
    site: null, // pátio em volta (makeSite, agora ou por tarefa)
    props: { update() {} }, // enfeites (makeProps, agora ou por tarefa)
    dayNight,
    kanbanMeshes,
    kanbanList,
    racks,
    slotGroups,
    previewGroup,
    dragFx,
    reducedMotion,
    hoverEnabled: !hasMatchMedia || media("(hover: hover)"),
    // Áreas e caminhos desenhados (preenchidos pela camada desenhada; a abertura e o mouse leem).
    drawnById: new Map(), // "area:A-1" -> { key, root }
    drawnMeshes: [],
    lifts: new Map(), // id do kanban -> pegar/soltar em andamento
    raycaster: new THREE.Raycaster(),
    state: {
      hoveredSlot: null, // caixa sob o mouse (o mouse escreve; o quadro e window.__hangar leem)
    },
  };
  stage.builder = createKanbanBuilder(stage, kanbanList.map((k) => k.id), getKanbans);
  if (later) stage.builder.add(makeProps);
  else makeProps();
  if (siteOpts && later) stage.builder.add(makeSite);
  else if (siteOpts) makeSite();
  return stage;
}
