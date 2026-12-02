import * as THREE from "three";
import { CONTENTS_LAYER } from "./binModel.js";
import { SUPPLY_COLORS } from "./buildSupply.js";
import { findOccluders, ownersOf, setRackOpacity } from "../core/occlusion.js";

// O que a busca destaca: abre a caixa encontrada (a virada para a câmera), brilho de raio-X nas
// caixas com o material e esmaecimento das estantes que tapam o que está em foco.
export function createSearchFocus(stage, { rig, picking }, { marksRef, selectedRef, xrayRef }) {
  const { camera, kanbanMeshes, slotGroups, racks, reducedMotion } = stage;
  const { controls } = rig;
  const { hoverFx } = picking;
  // Cada posição tem duas caixas (frente e verso): abre a que está virada para a câmera.
  const binWorld = new THREE.Vector3(), binFacing = new THREE.Vector3(), toCamera = new THREE.Vector3();
  const openFromSearch = ({ kanbanId, slotId }, time) => {
    const rack = kanbanMeshes.get(kanbanId);
    // ainda não montada: pede prioridade e espera ("wait": o quadro tenta de novo no seguinte)
    if (!rack) return stage.builder?.prioritize(kanbanId) ? "wait" : undefined;
    const candidates = slotGroups.filter((b) => b.userData.kanbanId === kanbanId && b.userData.slotId === slotId);
    if (!candidates.length) return;
    // Usa o destino do voo (para onde a câmera vai), não onde ela está agora.
    const view = controls.flight?.to || { x: controls.target.x, z: controls.target.z, angle: controls.angle, radius: controls.radius };
    const camera2d = { x: view.x + Math.sin(view.angle) * view.radius, z: view.z + Math.cos(view.angle) * view.radius };
    rack.updateMatrixWorld(true);
    const score = (bin) => {
      bin.getWorldPosition(binWorld);
      bin.getWorldDirection(binFacing); // o +z local já aponta para fora nos dois lados (o verso é girado 180°)
      toCamera.set(camera2d.x - binWorld.x, 0, camera2d.z - binWorld.z);
      return binFacing.dot(toCamera);
    };
    const best = candidates.reduce((a, b) => (score(b) > score(a) ? b : a));
    hoverFx.open(best, time);
  };
  // Esmaecimento: estantes entre a câmera e o que está em foco (selecionada, resultado da busca
  // ou o ponto que a câmera mira quando está perto) ficam translúcidas.
  const focusPoint = new THREE.Vector3();
  // Raio-X: as caixas com o material buscado ganham um brilho na cor da situação.
  const glowMats = {};
  const glowMat = (status) =>
    (glowMats[status] ??= new THREE.MeshBasicMaterial({ color: SUPPLY_COLORS[status] || SUPPLY_COLORS.unknown, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const glowGeo = new THREE.BoxGeometry(1, 1, 1);
  let glowKey = "";
  const glows = [];
  const syncGlows = () => {
    const xray = xrayRef?.current;
    const key = xray?.key || "";
    if (key === glowKey) return;
    glowKey = key;
    glows.splice(0).forEach((g) => g.parent?.remove(g));
    if (!xray) return;
    for (const bin of slotGroups) {
      const status = xray.slots.get(bin.userData.kanbanId + "|" + bin.userData.slotId);
      const crate = bin.userData.crate;
      if (!status || !crate) continue;
      crate.geometry.computeBoundingBox();
      const box3 = crate.geometry.boundingBox;
      const glow = new THREE.Mesh(glowGeo, glowMat(status));
      // preso à estante (visível de perto e de longe), seguindo a caixa quando ela é puxada
      const local = new THREE.Matrix4().compose(box3.getCenter(new THREE.Vector3()), new THREE.Quaternion(), box3.getSize(new THREE.Vector3()).addScalar(0.08));
      glow.userData.local = crate.matrix.clone().multiply(local);
      glow.userData.bin = bin;
      glow.matrixAutoUpdate = false;
      glow.renderOrder = 3;
      glow.layers.set(CONTENTS_LAYER);
      const rack = kanbanMeshes.get(bin.userData.kanbanId);
      (rack || bin).add(glow);
      glows.push(glow);
    }
  };
  // Brilhos seguem a caixa (perto) ou ficam na posição de casa (longe) e pulsam.
  const updateGlows = (time) => {
    glows.forEach((g) => {
      const home = g.userData.bin.userData.home;
      // perto: segue a caixa; longe: fica na posição de casa (a caixa está escondida)
      const bin = g.userData.bin;
      if (bin.parent?.visible === false && home) g.matrix.makeTranslation(home.x, home.y, home.z).multiply(new THREE.Matrix4().makeRotationY(bin.rotation.y)).multiply(g.userData.local);
      else g.matrix.multiplyMatrices(bin.matrix, g.userData.local);
    });
    if (glows.length) {
      const pulse = reducedMotion ? 0.45 : 0.32 + 0.18 * (0.5 + 0.5 * Math.sin(time / 260));
      Object.values(glowMats).forEach((m) => (m.opacity = pulse));
    }
  };
  const updateOcclusion = (damping) => {
    const targets = [...(marksRef?.current || [])].map((id) => kanbanMeshes.get(id)).filter(Boolean);
    // Durante um voo, o ponto mirado passa por trás da estante de destino: usa o destino final,
    // senão a própria estante em foco "tapa" o ponto e esmaece.
    const to = controls.flight?.to;
    const near = (to ? to.radius : controls.radius) < 30;
    if (to) focusPoint.set(to.x, to.y ?? 0, to.z);
    else focusPoint.copy(controls.target);
    if (near) targets.push(focusPoint);
    // Nunca esmaecem: o kanban selecionado e a estante onde a câmera está mirando.
    const keep = near ? ownersOf(focusPoint, racks) : new Set();
    if (selectedRef?.current) keep.add(selectedRef.current);
    const hidden = targets.length ? findOccluders(camera.position, targets, racks, keep) : new Set();
    const xray = xrayRef?.current;
    racks.forEach((g) => {
      if (g.userData.id === controls.dragging) hidden.delete(g.userData.id);
      // raio-X da busca: estantes sem o material ficam translúcidas (menos a selecionada)
      const ghost = xray && !xray.kanbans.has(g.userData.id) && g.userData.id !== selectedRef?.current && g.userData.id !== controls.dragging;
      g.userData.fadeGoal = ghost ? 0.12 : hidden.has(g.userData.id) ? 0.16 : 1;
      const current = g.userData.fade ?? 1;
      if (current === g.userData.fadeGoal && !g.userData.fadeDirty) return;
      g.userData.fadeDirty = false;
      let next = current + (g.userData.fadeGoal - current) * Math.min(1, damping * 2.2);
      if (Math.abs(next - g.userData.fadeGoal) < 0.01) next = g.userData.fadeGoal;
      g.userData.fade = next;
      setRackOpacity(g, next);
    });
  };
  return {
    openFromSearch,
    syncGlows,
    updateGlows,
    updateOcclusion,
    dispose: () => {
      glowGeo.dispose();
      Object.values(glowMats).forEach((m) => m.dispose());
    },
  };
}
