import * as THREE from "three";
import { releaseGoal, trackVelocity, velocityOf } from "../core/orbitMomentum.js";
import { alignTo, collisionAt } from "../../domain/hangar/placement.js";
import { moveArea } from "../../domain/hangar/stationLayout.js";
import { applyLod } from "./rackLod.js";
import { lift } from "../motion/liftMotion.js";

// Mouse e toque na cena: clicar (abrir caixa, selecionar, desenhar, GPS), arrastar (kanban, área,
// giro com embalo), pinça, hover das caixas e duplo clique. Devolve a função que desliga tudo.
export function attachPointerInput(stage, { rig, picking }, deps) {
  const { camera, renderer, kanbanMeshes, drawnMeshes, dragFx, lifts, maxRadius, raycaster, reducedMotion, state } = stage;
  const { controls } = rig;
  const { pickableRacks, snapPoint, showGhost, updateLabel, rayInHome, ghost, preview, hoverFx } = picking;
  const { layoutRef, toolRef, draftRef, presetRef, navRef, viewOnlyRef, selectedRef, focusRef } = deps;
  const { setLayout, setSelected, setSelectedSlotId, setNotice, setDraft, setCursorWorld, setCursorScreen } = deps;
  let clickStart = null;
  const pointer = new THREE.Vector2();
  const activePointers = new Map();
  let pinchDistance = 0;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    hit = new THREE.Vector3();
  const updatePointer = (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  let orbitSamples = []; // últimos movimentos do giro (para o embalo ao soltar)
  const onDown = (e) => {
    if (e.button !== 0) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    rig.stop();
    if (activePointers.size > 1) {
      controls.dragging = null;
      controls.down = true;
      const points = [...activePointers.values()];
      pinchDistance = Math.hypot(points[0].x-points[1].x, points[0].y-points[1].y);
      renderer.domElement.setPointerCapture(e.pointerId);
      return;
    }
    const wasHovered = state.hoveredSlot; // a caixa puxada pelo hover (o clique pode cair no "buraco" dela)
    hoverFx.hover(null, performance.now());
    state.hoveredSlot = null;
    controls.down = true;
    orbitSamples = [];
    clickStart = { x: e.clientX, y: e.clientY, bin: null };
    controls.lastX = e.clientX;
    controls.lastY = e.clientY;
    const screen = updatePointer(e);
    setCursorScreen(screen);
    raycaster.setFromCamera(pointer, camera);
    // GPS: escolhendo "minha posição" — o clique no chão vira a localização.
    if (navRef?.current?.picking && raycaster.ray.intersectPlane(plane, hit)) {
      navRef.current.onPick?.({ x: hit.x, z: hit.z });
      controls.down = false;
      clickStart = null;
      return;
    }
    // Estação pronta: um clique coloca a área no tamanho escolhido.
    if (!viewOnlyRef.current && toolRef.current === "area" && presetRef?.current) {
      if (raycaster.ray.intersectPlane(plane, hit)) {
        const c = showGhost(snapPoint(hit.x, hit.z));
        if (c) presetRef.current.onPlace?.(c);
      }
      controls.down = false;
      return;
    }
    if (!viewOnlyRef.current && (toolRef.current === "area" || toolRef.current === "path")) {
      if (raycaster.ray.intersectPlane(plane, hit)) {
        const point = snapPoint(hit.x, hit.z);
        const next = [...draftRef.current, point];
        draftRef.current = next;
        setDraft(next);
        setCursorWorld(point);
        preview.refresh(next, null);
      }
      controls.down = false;
      return;
    }
    let hits = raycaster.intersectObjects([...pickableRacks(), ...drawnMeshes], true);
    // clicou onde a caixa puxada estava (ela saiu de baixo do mouse): o clique vale para ela
    let first = hits[0]?.object;
    while (first && !first.userData.slotId && !first.userData.id) first = first.parent;
    if (wasHovered && !first?.userData.slotId && rayInHome(wasHovered)) hits = [{ object: wasHovered.userData.crate }];
    if (hits.length) {
      const hitObject = hits[0].object;
      let slotOwner = null;
      let o = hitObject;
      while (o.parent && !o.userData.id) {
        if (o.userData.slotId) slotOwner = o;
        o = o.parent;
      }
      controls.dragging = viewOnlyRef.current || o.userData.kind ? null : o.userData.id;
      controls.lastValid = controls.dragging ? { x: o.position.x, z: o.position.z } : null;
      controls.blocked = null;
      // Área já selecionada: arrastar move a área (a primeira vez só seleciona, para não atrapalhar a câmera).
      if (!viewOnlyRef.current && o.userData.kind === "area" && selectedRef?.current === o.userData.id && raycaster.ray.intersectPlane(plane, hit)) {
        controls.draggingArea = { id: o.userData.id, root: o, start: snapPoint(hit.x, hit.z), dx: 0, dz: 0 };
      }
      setSelected(o.userData.id);
      if (clickStart) clickStart.bin = slotOwner;
      if (slotOwner) {
        setSelectedSlotId(slotOwner.userData.slotId);
        setNotice(`${o.userData.id} · caixa ${slotOwner.userData.slotId}`);
      } else {
        setSelectedSlotId(null);
      }
    }
    renderer.domElement.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    if (activePointers.has(e.pointerId)) activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size > 1) {
      const points = [...activePointers.values()];
      const nextDistance = Math.hypot(points[0].x-points[1].x, points[0].y-points[1].y);
      controls.radiusGoal = Math.max(9, Math.min(maxRadius, controls.radiusGoal + (pinchDistance-nextDistance)*0.08));
      controls.radius = controls.radiusGoal; // pinça segue os dedos 1:1
      pinchDistance = nextDistance;
      return;
    }
    if (!controls.down) {
      if (toolRef.current === "select") {
        updatePointer(e);
        raycaster.setFromCamera(pointer, camera);
        let hit = raycaster.intersectObjects(pickableRacks(), true)[0]?.object;
        // estante sob o mouse fica "de perto" (caixas de verdade) enquanto o mouse estiver nela:
        // de longe as caixas não respondem, e a troca na fronteira fazia a caixa ir e voltar
        let rack = hit;
        while (rack && !rack.userData.id) rack = rack.parent;
        if (rack?.userData.bins) {
          rack.userData.nearUntil = performance.now() + 700;
          if (rack.userData.lod?.near === false) {
            applyLod(rack, { near: true, contents: false });
            rack.updateMatrixWorld(true);
            hit = raycaster.intersectObjects(pickableRacks(), true)[0]?.object;
          }
        }
        let owner = hit;
        while (owner && !owner.userData.slotId) owner = owner.parent;
        // A caixa puxada sai do lugar e o mouse fica no "buraco": continua sendo ela enquanto o
        // mouse estiver no espaço original dela (senão ela volta, é puxada de novo e treme).
        if (!owner && state.hoveredSlot && rayInHome(state.hoveredSlot)) owner = state.hoveredSlot;
        const nextHoveredSlot = owner || null;
        if (nextHoveredSlot !== state.hoveredSlot) {
          state.hoveredSlot = nextHoveredSlot;
          updateLabel(state.hoveredSlot);
        }
        hoverFx.hover(state.hoveredSlot, performance.now());
        renderer.domElement.style.cursor = navRef?.current?.picking ? "crosshair" : state.hoveredSlot ? "pointer" : "grab";
      }
      if (toolRef.current === "area" && presetRef?.current) {
        hoverFx.hover(null, performance.now());
        updatePointer(e);
        raycaster.setFromCamera(pointer, camera);
        if (raycaster.ray.intersectPlane(plane, hit)) showGhost(snapPoint(hit.x, hit.z));
        renderer.domElement.style.cursor = "copy";
        return;
      }
      ghost.visible = false;
      if (toolRef.current === "area" || toolRef.current === "path") {
        hoverFx.hover(null, performance.now());
        const screen = updatePointer(e);
        setCursorScreen(screen);
        raycaster.setFromCamera(pointer, camera);
        if (raycaster.ray.intersectPlane(plane, hit)) {
          const point = snapPoint(hit.x, hit.z);
          setCursorWorld((prev) =>
            !prev || prev.x !== point.x || prev.z !== point.z ? point : prev,
          );
          preview.refresh(draftRef.current, point);
        }
      }
      return;
    }
    const dx = e.clientX - controls.lastX,
      dy = e.clientY - controls.lastY;
    controls.lastX = e.clientX;
    controls.lastY = e.clientY;
    if (controls.draggingArea) {
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(plane, hit)) {
        const drag = controls.draggingArea;
        const p = snapPoint(hit.x, hit.z);
        drag.dx = p.x - drag.start.x;
        drag.dz = p.z - drag.start.z;
        drag.root.position.set(drag.dx, 0, drag.dz);
      }
      return;
    }
    if (controls.dragging) {
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(plane, hit)) {
        const m = kanbanMeshes.get(controls.dragging);
        const id = controls.dragging;
        const current = layoutRef.current;
        const others = current.kanbans.filter((k) => k.id !== id);
        const point = alignTo(snapPoint(hit.x, hit.z), others);
        m.position.x = point.x;
        m.position.z = point.z;
        // cabe aqui? (outro kanban, estação ou caminho)
        const rotation = current.kanbans.find((k) => k.id === id)?.rotation || 0;
        const blocked = collisionAt({ id, x: point.x, z: point.z, rotation }, current);
        if (!blocked) controls.lastValid = { x: point.x, z: point.z };
        controls.blocked = blocked;
        dragFx.show(point, rotation, blocked, point.guides);
        // começou a arrastar de verdade: a estante sobe (um clique sozinho não levanta nada)
        if (!reducedMotion && lifts.get(controls.dragging)?.kind !== "up") lifts.set(controls.dragging, lift("up", m.position.y, performance.now()));
      }
    } else {
      // girar e afastar seguem o mouse/dedo 1:1 (sem suavizar); a velocidade fica guardada para o embalo
      const turn = -dx * 0.006;
      controls.angleGoal += turn;
      controls.radiusGoal = Math.max(28, Math.min(maxRadius, controls.radiusGoal + dy * 0.08));
      controls.angle = controls.angleGoal;
      controls.radius = controls.radiusGoal;
      orbitSamples = trackVelocity(orbitSamples, turn, performance.now());
    }
  };
  const onUp = (e) => {
    activePointers.delete(e.pointerId);
    // Clique sem arrastar: abre a caixa clicada (de novo na mesma fecha; no vazio, fecha).
    if (clickStart && !activePointers.size && Math.hypot(e.clientX - clickStart.x, e.clientY - clickStart.y) < 6) {
      const bin = clickStart.bin;
      hoverFx.open(bin && bin !== hoverFx.opened() ? bin : null, performance.now());
    }
    clickStart = null;
    if (activePointers.size) { controls.down = true; return; }
    if (controls.draggingArea) {
      const { id, dx, dz } = controls.draggingArea;
      controls.draggingArea = null;
      if (dx || dz) {
        // salva a área no lugar novo; a cena troca o grupo deslocado pelo refeito nos pontos novos
        setLayout((prev) => ({ ...prev, areas: prev.areas.map((a) => (a.id === id ? { ...a, points: moveArea(a.points, dx, dz) } : a)) }));
        setNotice("Área movida.");
      }
    }
    if (controls.dragging) {
      const id = controls.dragging,
        m = kanbanMeshes.get(id);
      dragFx.hide();
      // não cabe onde soltou: volta deslizando para o último lugar livre
      const back = controls.blocked && controls.lastValid;
      const slide = back ? { from: { x: m.position.x, z: m.position.z }, to: { ...controls.lastValid } } : null;
      if (back) {
        const names = { kanban: "em cima do", area: "dentro da estação", path: "bloqueando o caminho" };
        setNotice(`Não cabe ali (${names[controls.blocked.kind]} ${controls.blocked.id}). Voltou para o último lugar livre.`);
        m.position.x = controls.lastValid.x;
        m.position.z = controls.lastValid.z;
      }
      if (lifts.get(id)?.kind === "up" || slide) lifts.set(id, { ...lift("down", m.position.y, performance.now()), slide }); // solta: cai no lugar
      const final = { x: m.position.x, z: m.position.z }; // guardado agora: a animação mexe na posição depois
      controls.blocked = null;
      controls.lastValid = null;
      setLayout((prev) => ({
        ...prev,
        kanbans: prev.kanbans.map((k) =>
          k.id === id ? { ...k, x: final.x, z: final.z } : k,
        ),
      }));
      controls.dragging = null;
      if (!back) setNotice("Posição salva neste navegador.");
    } else if (orbitSamples.length && !reducedMotion) {
      // soltou girando: continua com a velocidade do gesto e desacelera
      controls.angleGoal = releaseGoal(controls.angle, velocityOf(orbitSamples, performance.now()));
    }
    orbitSamples = [];
    controls.down = false;
  };
  const onDoubleClick = (e) => {
    updatePointer(e);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickableRacks(), true)[0]?.object;
    let rack = hit;
    while (rack && !rack.userData.id) rack = rack.parent;
    const kanban = layoutRef.current.kanbans.find((item) => item.id === rack?.userData.id);
    const other = !kanban && stage.site?.pick(raycaster, [stage.layers.structure]); // outro prédio do pátio (as paredes tapam)
    if (!kanban) return other && deps.onEnterOtherRef?.current?.(other, rig.view()); // vista atual: o voo parte dela
    setSelected(kanban.id);
    focusRef.current(kanban.x, kanban.z, 11, THREE.MathUtils.degToRad(kanban.rotation || 0));
    setNotice(kanban.name + " · passe o cursor sobre uma caixa para ver o conteúdo");
  };
  const onContextMenu = (e) => e.preventDefault();
  const onLeave = () => { ghost.visible = false; state.hoveredSlot = null; updateLabel(null); renderer.domElement.style.cursor = "grab"; hoverFx.hover(null, performance.now()); };
  const listeners = [
    ["dblclick", onDoubleClick],
    ["contextmenu", onContextMenu],
    ["pointerdown", onDown],
    ["pointermove", onMove],
    ["pointerup", onUp],
    ["pointercancel", onUp],
    ["pointerleave", onLeave],
  ];
  listeners.forEach(([type, fn]) => renderer.domElement.addEventListener(type, fn));
  return () => listeners.forEach(([type, fn]) => renderer.domElement.removeEventListener(type, fn));
}
