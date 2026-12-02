import * as THREE from "three";
import { releaseGoal, trackVelocity, velocityOf } from "../core/orbitMomentum.js";
import { canPlace, snapPose } from "../../domain/factory/site.js";

// Mouse, toque e teclado do pátio:
// - clique numa casca seleciona, clique fora tira a seleção;
// - arrastar uma casca move (fantasma verde ou vermelho; soltar onde não cabe volta à última pose válida);
// - arrastar o gramado gira e afasta a câmera (com embalo), roda do mouse e pinça aproximam;
// - R gira o selecionado 90° (Shift+R, 5°); duplo clique numa casca entra nela.
// Devolve a função que desliga tudo.
const CLICK_PX = 6;

const sameSpot = (a, b) => a.x === b.x && a.z === b.z && (a.rotation ?? 0) === (b.rotation ?? 0);
const typing = (el) =>
  !!el && (el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === "INPUT" && !/^(range|checkbox|radio|button)$/.test(el.type)));

export function attachSitePointer(stage, layer, { getFactory, getSelected, setters, resync }) {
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
      if (down?.dragging) cancelDrag();
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
      down = null;
      return;
    }
    samples = [];
    down = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, dragging: false };
    const id = shellUnder(e);
    const b = id && getFactory().buildings.find((o) => o.id === id);
    const at = groundUnder(e);
    if (b && at) {
      const start = { x: b.x, z: b.z, rotation: b.rotation ?? 0 };
      Object.assign(down, { id, start, pose: start, lastValid: start, valid: true, offset: { x: at.x - b.x, z: at.z - b.z } });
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
      el.style.cursor = shellUnder(e) ? "pointer" : "grab";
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
      }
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
      // clique: casca seleciona, gramado (ou céu) tira a seleção
      call("setSelectedBuilding", d.id ?? null);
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
    if (down?.dragging && down.id) {
      if (lost(down)) {
        layer.setDragging(null);
        layer.setGhost(null);
      } else cancelDrag();
    }
    down = null;
  };

  const onDoubleClick = (e) => {
    const id = shellUnder(e);
    if (id) call("onEnter", id);
  };

  const onWheel = (e) => {
    e.preventDefault();
    stage.zoom(Math.exp(e.deltaY * 0.0012));
  };

  const onKey = (e) => {
    if (e.code !== "KeyR" && e.key?.toLowerCase() !== "r") return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || typing(e.target) || down?.dragging) return;
    if (el.closest(".log-flying")) return; // voo de entrada: girar o prédio mudaria o destino
    const id = getSelected();
    if (!id) return;
    e.preventDefault();
    call("onRotate", id, e.shiftKey ? 5 : 90, e.shiftKey);
  };

  const onLeave = () => {
    if (!down) el.style.cursor = "grab";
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
