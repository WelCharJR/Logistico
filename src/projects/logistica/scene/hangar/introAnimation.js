import * as THREE from "three";
import { INTRO, introDelays, introDropY, introOrder, introRiseY } from "../motion/liftMotion.js";

// A abertura (áreas sobem, kanbans caem) toca uma vez por carregamento da página: não repete quando
// a cena é refeita (kanban novo, tamanho do hangar). Marcada no primeiro quadro desenhado, para o
// StrictMode (que monta e desmonta antes de desenhar) não gastar a abertura.
let introPlayed = false;

// Abertura do projeto: plano montado agora, relógio começa no primeiro quadro.
export function createIntro(stage) {
  const { drawnById, kanbanMeshes, lifts, reducedMotion } = stage;
  let intro = null;
  if (!introPlayed && !reducedMotion) {
    const areaRoots = [...drawnById.entries()].filter(([id]) => id.startsWith("area:")).map(([, e]) => e.root);
    const center = (root) => new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3());
    const areaItems = introOrder(areaRoots.map((root) => ({ root, c: center(root) })), (a) => a.c.x, (a) => a.c.z);
    const rackItems = introOrder([...kanbanMeshes.entries()].map(([id, root]) => ({ id, root })), (a) => a.root.position.x, (a) => a.root.position.z);
    const areaDelays = introDelays(areaItems.length, INTRO.areaStep);
    const kanbanStart = (areaItems.length ? Math.min(areaDelays[areaDelays.length - 1], 240) : 0) + INTRO.kanbansAfter;
    const rackDelays = introDelays(rackItems.length, INTRO.kanbanStep).map((d) => d + kanbanStart);
    intro = { start: null, areas: areaItems.map((a, i) => ({ root: a.root, delay: areaDelays[i] })), racks: rackItems.map((r, i) => ({ ...r, delay: rackDelays[i] })) };
    intro.areas.forEach((a) => (a.root.position.y = INTRO.riseFrom));
    intro.racks.forEach((r) => (r.root.visible = false));
  }
  const update = (time) => {
    if (!intro) return;
    if (intro.start === null) {
      introPlayed = true;
      intro.start = time + 120;
    }
    let running = false;
    for (const a of intro.areas) {
      const elapsed = time - intro.start - a.delay;
      a.root.position.y = introRiseY(elapsed);
      if (elapsed < INTRO.riseMs) running = true;
    }
    for (const r of intro.racks) {
      if (lifts.has(r.id)) continue; // pegou durante a abertura: a mão manda
      const elapsed = time - intro.start - r.delay;
      r.root.visible = elapsed >= 0;
      r.root.position.y = introDropY(elapsed);
      if (elapsed < INTRO.dropMs) running = true;
    }
    if (!running) {
      intro.areas.forEach((a) => (a.root.position.y = 0));
      intro.racks.forEach((r) => ((r.root.visible = true), (r.root.position.y = 0)));
      intro = null;
    }
  };
  return { update };
}
