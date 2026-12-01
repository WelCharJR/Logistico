import * as THREE from "three";
import { COLORS } from "../core/theme.js";
import { createPreview } from "./createPreview.js";
import { createHoverFx } from "./createHoverFx.js";
import { STATUS, slotStatus } from "../../domain/stock/stock.js";
import { clampCenter } from "../../domain/hangar/stationLayout.js";

// O que o mouse alcança: estantes clicáveis, encaixe na malha, prévia do desenho, fantasma da
// estação pronta, etiqueta da caixa, efeito de hover e o "buraco" da caixa puxada (rayInHome).
export function createPicking(stage, { layoutRef, snapRef, toolRef, pathTypeRef, clearPreviewRef, presetRef }) {
  const { scene, bounds, kanbanMeshes, previewGroup, raycaster, reducedMotion, hoverEnabled } = stage;
  // Estantes esmaecidas (na frente do que se quer ver) não recebem cliques nem hover:
  // o clique passa para a estante de trás.
  // O que pode ser clicado: estante de perto inteira; de longe só a estrutura e a versão fundida
  // (as caixas escondidas não entram no raio do mouse, que fica bem mais leve com muitos kanbans).
  const pickableRacks = () =>
    [...kanbanMeshes.values()]
      .filter((g) => (g.userData.fadeGoal ?? 1) === 1)
      .flatMap((g) => (g.userData.lod?.near === false ? g.children.filter((c) => c !== g.userData.bins) : [g]));
  const snapPoint = (x, z) =>
    snapRef.current
      ? { x: Math.round(x), z: Math.round(z) }
      : { x: Number(x.toFixed(1)), z: Number(z.toFixed(1)) };
  const preview = createPreview(previewGroup, toolRef, pathTypeRef);
  clearPreviewRef.current = preview.clear;
  // Prévia da estação pronta (ferramenta de área com tamanho escolhido): retângulo que segue o mouse.
  const ghost = new THREE.Group();
  ghost.visible = false;
  const ghostFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: COLORS.blue, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
  );
  ghostFill.rotation.x = -Math.PI / 2;
  ghostFill.position.y = 0.08;
  const ghostEdge = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, z]) => new THREE.Vector3(x, 0.09, z))),
    new THREE.LineBasicMaterial({ color: COLORS.blue }),
  );
  // seta na ponta "da frente" (eixo comprido), para ver para onde a peça aponta ao girar
  const ghostArrow = new THREE.Mesh(new THREE.CircleGeometry(0.6, 3), new THREE.MeshBasicMaterial({ color: COLORS.blue, transparent: true, opacity: 0.7 }));
  ghostArrow.rotation.x = -Math.PI / 2;
  ghost.add(ghostFill, ghostEdge, ghostArrow);
  scene.add(ghost);
  // Mostra a prévia centrada no ponto (presa dentro do hangar); devolve o centro usado.
  const showGhost = (point) => {
    const p = presetRef?.current;
    if (!p) return (ghost.visible = false), null;
    const c = clampCenter(point.x, point.z, p.length, p.width, p.angle, bounds);
    ghost.position.set(c.x, 0, c.z);
    ghost.rotation.y = -p.angle;
    ghostFill.scale.set(p.length, p.width, 1);
    ghostEdge.scale.set(p.length, 1, p.width);
    ghostArrow.position.set(p.length / 2 - 1, 0.1, 0);
    for (const m of [ghostFill.material, ghostEdge.material, ghostArrow.material]) m.color.set(p.color || COLORS.blue);
    ghost.visible = true;
    return c;
  };
  // Puxada da caixa e porcas/parafusos no hover: só com mouse e respeitando "reduzir movimento".
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 512;
  labelCanvas.height = 144;
  const labelContext = labelCanvas.getContext("2d");
  const labelTexture = new THREE.CanvasTexture(labelCanvas);
  labelTexture.colorSpace = THREE.SRGBColorSpace;
  const labelMaterial = new THREE.SpriteMaterial({ map: labelTexture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  const labelSprite = new THREE.Sprite(labelMaterial);
  labelSprite.scale.set(3.2, 0.9, 1);
  labelSprite.renderOrder = 20;
  labelSprite.visible = false;
  scene.add(labelSprite);
  let labelKey = "";
  const updateLabel = (bin) => {
    if (!bin) { labelSprite.visible = false; labelKey = ""; return; }
    const item = layoutRef.current.kanbans.find((k) => k.id === bin.userData.kanbanId)?.slots.find((slot) => slot.id === bin.userData.slotId);
    if (!item) return;
    const state = slotStatus(item);
    const key = [bin.userData.kanbanId, item.id, item.code, item.name, item.qty, item.unit, state.status].join("|");
    // cor da situação do estoque (barra lateral e última linha)
    const toneColor = { green: "#16884a", amber: "#a86b00", red: "#d1343a", gray: "#5d6778" }[STATUS[state.status]?.tone] || "#2f55e4";
    if (key !== labelKey) {
      labelKey = key;
      labelContext.clearRect(0, 0, 512, 144);
      labelContext.fillStyle = "#ffffff";
      labelContext.beginPath(); labelContext.roundRect(4, 4, 504, 136, 22); labelContext.fill();
      labelContext.strokeStyle = "#dfe5ef";
      labelContext.lineWidth = 3;
      labelContext.stroke();
      labelContext.fillStyle = item.code ? toneColor : "#aab6cc";
      labelContext.beginPath(); labelContext.roundRect(22, 26, 8, 92, 4); labelContext.fill();
      labelContext.textAlign = "left";
      labelContext.fillStyle = "#1d2433";
      labelContext.font = "800 31px Inter, system-ui, sans-serif";
      labelContext.fillText(item.code || "Caixa vazia", 46, 50, 440);
      labelContext.fillStyle = "#5b6578";
      labelContext.font = "500 23px Inter, system-ui, sans-serif";
      labelContext.fillText(item.name || "Sem material cadastrado", 46, 84, 440);
      labelContext.fillStyle = item.code ? toneColor : "#2f55e4";
      labelContext.font = "700 20px Inter, system-ui, sans-serif";
      const where = bin.userData.kanbanId + " · " + item.id;
      labelContext.fillText(item.code ? where + " · " + item.qty + " " + item.unit + " · " + STATUS[state.status].label : where, 46, 116, 440);
      labelTexture.needsUpdate = true;
    }
    labelSprite.visible = true;
  };
  const hoverFx = createHoverFx(scene, {
    enabled: hoverEnabled,
    reducedMotion,
    isFilled: (kanbanId, slotId) =>
      !!layoutRef.current.kanbans
        .find((k) => k.id === kanbanId)
        ?.slots?.find((slot) => slot.id === slotId)?.code,
  });
  // A caixa puxada sai do lugar: o raio do mouse ainda está no espaço original dela?
  const homeMatrix = new THREE.Matrix4(),
    homeRay = new THREE.Ray(),
    homeBox = new THREE.Box3();
  const rayInHome = (bin) => {
    const crate = bin.userData.crate,
      home = bin.userData.home,
      rack = kanbanMeshes.get(bin.userData.kanbanId);
    if (!crate || !home || !rack) return false;
    crate.geometry.boundingBox || crate.geometry.computeBoundingBox();
    homeBox.copy(crate.geometry.boundingBox).expandByScalar(0.02);
    homeMatrix.compose(home, bin.quaternion, bin.scale).premultiply(rack.matrixWorld).multiply(crate.matrix);
    homeRay.copy(raycaster.ray).applyMatrix4(homeMatrix.invert());
    return homeRay.intersectsBox(homeBox);
  };
  return {
    pickableRacks,
    snapPoint,
    showGhost,
    updateLabel,
    rayInHome,
    ghost,
    preview,
    hoverFx,
    label: { sprite: labelSprite, material: labelMaterial },
    dispose: () => {
      hoverFx.dispose();
      scene.remove(labelSprite);
      labelTexture.dispose();
      labelMaterial.dispose();
    },
  };
}
