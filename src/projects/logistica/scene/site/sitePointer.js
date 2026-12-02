import * as THREE from "three";
import { releaseGoal, trackVelocity, velocityOf } from "../core/orbitMomentum.js";
import { canPlace, snapPose } from "../../domain/factory/site.js";
import { isHangar } from "../../domain/factory/buildingTypes.js";
import { createSurfaceDrag } from "./surfacePointer.js";

// Mouse, toque e teclado do pátio:
// - clique numa casca seleciona; sem casca, a peça de terreno sob o ponto (surfaceAt); fora tira a seleção;
// - arrastar uma casca move (fantasma verde ou vermelho; soltar onde não cabe volta à última pose válida);
//   arrastar a peça de terreno JÁ selecionada move na grade (surfacePointer.js; peça não colide);
//   sobre uma peça não selecionada o arrasto gira a câmera (pista e pavimento enchem a vista);
// - arrastar o gramado gira e afasta a câmera (com embalo), roda do mouse e pinça aproximam;
// - R gira o selecionado 90° (Shift+R, 5°): prédio ou retângulo de terreno (rua não gira); duplo
//   clique num hangar entra nele (num prédio que não é hangar, só seleciona: não há nada dentro).
// Com getTool() === "road" (ferramenta de rua): o clique põe um ponto (onRoadPoint, sem selecionar),
// o duplo clique termina (onRoadFinish, sem entrar), mexer o mouse move o trecho fantasma
// (onRoadHover) e arrastar continua girando a câmera.
// setters: setSelectedBuilding(id|null) (prédio ou peça), onMove, onRotate, onEnter, onRoadPoint,
// onRoadFinish, onMoveSurface(id, { dx, dz }), onRotateSurface(id, deg, free).
// Devolve a função que desliga tudo.
const CLICK_PX = 6;

const sameSpot = (a, b) => a.x === b.x && a.z === b.z && (a.rotation ?? 0) === (b.rotation ?? 0);
const typing = (el) =>
  !!el && (el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === "INPUT" && !/^(range|checkbox|radio|button)$/.test(el.type)));

export function attachSitePointer(stage, layer, { getFactory, getSelected, getTool = () => null, setters, resync, onRoadHover = () => {} }) {
  const { camera, renderer, controls, reducedMotion } = stage;
  const el = renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const pointers = new Map();
  let pinch = 0;
  let down = null; // { x, y, lastX, lastY, id?, offset?, start?, pose?, lastValid?, valid?, dragging }
  let samples = [];
  const call = (name, ...args) => setters?.[name]?.(...args);
  const road = () => getTool() === "road";
  const surfaces = createSurfaceDrag(layer, { getFactory, call });

  const aim = (e) => {
    const rect = el.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
  };
  const shellUnder = (e) => {
    aim(e);
    let o = raycaster.intersectObjects(layer.shells(), true)[0]?.object;
    while (o && !o.userData.buildingId) o = o.parent;
    return o?.userData.buildingId ?? null;
  };
  const groundUnder = (e) => {
    aim(e);
    return raycaster.ray.intersectPlane(ground, hit) ? { x: hit.x, z: hit.z } : null;
  };

  const onDown = (e) => {
    if (e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    el.setPointerCapture?.(e.pointerId);
    if (pointers.size > 1) {
      // segundo dedo: vira pinça (cancela o arrasto em andamento)
      if (down?.dragging && down.id) cancelDrag();
      if (down?.surface) surfaces.cancel();
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
      down = null;
      return;
    }
    samples = [];
    down = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, dragging: false };
    if (road()) return; // ferramenta de rua: clique põe ponto, arrastar gira a câmera
    const id = shellUnder(e);
    const b = id && getFactory().buildings.find((o) => o.id === id);
    const at = groundUnder(e);
    if (b && at) {
      const start = { x: b.x, z: b.z, rotation: b.rotation ?? 0 };
      Object.assign(down, { id, start, pose: start, lastValid: start, valid: true, offset: { x: at.x - b.x, z: at.z - b.z } });
    } else if (!id) {
      down.picked = surfaces.at(at); // clique sem arrasto seleciona esta peça
      down.surface = surfaces.begin(at, getSelected());
    }
  };

  const cancelDrag = () => {
    layer.setDragging(null);
    layer.place(down.id, down.start);
    layer.setGhost(null);
  };
  // O prédio arrastado sumiu da fábrica (apagado, desfeito): o arrasto acaba sem onMove.
  const lost = (d) => !layer.shellOf(d.id) || !getFactory().buildings.some((b) => b.id === d.id);

  const onMove = (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size > 1) {
      const [a, b] = [...pointers.values()];
      const next = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0 && next > 0) {
        stage.zoom(pinch / next);
        controls.radius = controls.radiusGoal; // pinça segue os dedos 1:1
      }
      pinch = next;
      return;
    }
    if (!down) {
      if (road()) {
        el.style.cursor = "crosshair";
        onRoadHover(groundUnder(e));
      } else el.style.cursor = shellUnder(e) || surfaces.at(groundUnder(e)) ? "pointer" : "grab";
      return;
    }
    const dx = e.clientX - down.lastX;
    const dy = e.clientY - down.lastY;
    down.lastX = e.clientX;
    down.lastY = e.clientY;
    if (!down.dragging && Math.hypot(e.clientX - down.x, e.clientY - down.y) < CLICK_PX) return;
    if (!down.dragging) {
      down.dragging = true;
      if (down.id) {
        layer.setDragging(down.id);
        el.style.cursor = "grabbing";
        if (getSelected() !== down.id) call("setSelectedBuilding", down.id);
      } else if (down.surface) {
        el.style.cursor = "grabbing";
        if (getSelected() !== down.surface.id) call("setSelectedBuilding", down.surface.id);
      }
    }
    if (down.surface) {
      if (!surfaces.move(down.surface, groundUnder(e))) {
        down = null;
        el.style.cursor = "grab";
      }
      return;
    }
    if (down.id) {
      if (lost(down)) {
        layer.setDragging(null);
        layer.setGhost(null);
        down = null;
        el.style.cursor = "grab";
        return;
      }
      const at = groundUnder(e);
      if (!at) return;
      const snapped = snapPose({ x: at.x - down.offset.x, z: at.z - down.offset.z, rotation: 0 });
      const pose = { x: snapped.x, z: snapped.z, rotation: down.start.rotation };
      if (sameSpot(pose, down.pose) && down.ghostShown) return;
      down.pose = pose;
      down.valid = canPlace(getFactory(), down.id, pose);
      if (down.valid) down.lastValid = pose;
      down.ghostShown = true;
      layer.place(down.id, pose);
      layer.setGhost(down.id, pose, down.valid);
      return;
    }
    // giro e distância seguem o gesto 1:1; a velocidade fica guardada para o embalo
    const turn = -dx * 0.006;
    controls.angleGoal += turn;
    controls.angle = controls.angleGoal;
    stage.zoom(Math.max(0.5, 1 + dy * 0.004));
    controls.radius = controls.radiusGoal;
    samples = trackVelocity(samples, turn, performance.now());
  };

  const onUp = (e) => {
    pointers.delete(e.pointerId);
    if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
    if (!down) {
      if (!pointers.size) pinch = 0;
      return;
    }
    const d = down;
    down = null;
    if (!d.dragging) {
      if (road()) {
        if (e.detail >= 2) return; // 2º clique do duplo clique: o dblclick conclui, sem ponto a mais
        const at = groundUnder(e);
        if (at) call("onRoadPoint", at);
        return;
      }
      // clique: casca seleciona, depois a peça de terreno; gramado (ou céu) tira a seleção
      call("setSelectedBuilding", d.id ?? d.picked ?? null);
      return;
    }
    if (d.surface) {
      if (surfaces.end(d.surface)) resync?.();
      el.style.cursor = "pointer";
      return;
    }
    if (d.id) {
      layer.setDragging(null);
      layer.setGhost(null);
      if (lost(d)) return;
      const final = d.valid ? d.pose : d.lastValid;
      layer.place(d.id, final);
      el.style.cursor = "pointer";
      if (!sameSpot(final, d.start)) {
        call("onMove", d.id, final);
        // se o app não aceitar a mudança, a casca volta para onde a fábrica diz
        resync?.();
      }
      return;
    }
    if (samples.length && !reducedMotion) controls.angleGoal = releaseGoal(controls.angle, velocityOf(samples, performance.now()));
    samples = [];
  };

  const onCancel = (e) => {
    pointers.delete(e.pointerId);
    if (down?.surface) surfaces.cancel();
    if (down?.dragging && down.id) {
      if (lost(down)) {
        layer.setDragging(null);
        layer.setGhost(null);
      } else cancelDrag();
    }
    down = null;
  };

  const onDoubleClick = (e) => {
    if (road()) {
      e.preventDefault();
      call("onRoadFinish");
      return;
    }
    const id = shellUnder(e);
    const b = id && getFactory().buildings.find((o) => o.id === id);
    if (!b) return;
    if (isHangar(b)) call("onEnter", id);
    else call("setSelectedBuilding", id);
  };

  const onWheel = (e) => {
    e.preventDefault();
    stage.zoom(Math.exp(e.deltaY * 0.0012));
  };

  const onKey = (e) => {
    if (e.code !== "KeyR" && e.key?.toLowerCase() !== "r") return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || typing(e.target) || down?.dragging) return;
    if (el.closest(".log-flying") || road()) return; // voo de entrada: girar o prédio mudaria o destino
    const id = getSelected();
    const deg = e.shiftKey ? 5 : 90;
    if (id && getFactory().buildings.some((b) => b.id === id)) {
      e.preventDefault();
      call("onRotate", id, deg, e.shiftKey);
    } else if (surfaces.rotatable(id)) {
      e.preventDefault();
      call("onRotateSurface", id, deg, e.shiftKey);
    }
  };

  const onLeave = () => {
    if (!down) el.style.cursor = "grab";
    if (road()) onRoadHover(null);
  };
  const onContextMenu = (e) => e.preventDefault();

  const listeners = [
    [el, "pointerdown", onDown],
    [el, "pointermove", onMove],
    [el, "pointerup", onUp],
    [el, "pointercancel", onCancel],
    [el, "pointerleave", onLeave],
    [el, "dblclick", onDoubleClick],
    [el, "contextmenu", onContextMenu],
    [el, "wheel", onWheel, { passive: false }],
    [window, "keydown", onKey],
  ];
  listeners.forEach(([target, type, fn, opts]) => target.addEventListener(type, fn, opts));
  return () => listeners.forEach(([target, type, fn]) => target.removeEventListener(type, fn));
}
