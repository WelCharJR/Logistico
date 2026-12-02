import { useEffect, useRef } from "react";
import { collisionAt } from "../domain/hangar/placement.js";
import { moveArea } from "../domain/hangar/stationLayout.js";

// Atalhos de teclado: desfazer/refazer, girar a prévia da estação, mover e girar o item selecionado.
// Não disparam enquanto se digita num campo, nem com a tela escondida ou voando (enabled: false).
export function useKeyboardShortcuts({ enabled = true, layout, setLayout, setNotice, viewOnly, tool, selected, areaPreset, rotatePreset, rotateAreaBy, changeArea, rotateKanban, stepHistory }) {
  const stepHistoryRef = useRef(stepHistory);
  stepHistoryRef.current = stepHistory;

  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (event) => {
      const typing = event.target instanceof HTMLElement && (event.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName));
      // Ctrl+Z desfaz, Ctrl+Shift+Z / Ctrl+Y refaz (nos campos de texto fica o desfazer do próprio campo)
      const mod = event.ctrlKey || event.metaKey;
      const k = event.key.toLowerCase();
      if (mod && !typing && !viewOnly && (k === "z" || k === "y")) {
        event.preventDefault();
        stepHistoryRef.current(k === "y" || event.shiftKey ? 1 : -1);
        return;
      }
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || /INPUT|TEXTAREA|SELECT|BUTTON/.test(event.target.tagName))) return;
      if (viewOnly || event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      // Estação pronta: R gira a prévia antes de colocar.
      if (tool === "area" && areaPreset && key === "r") {
        event.preventDefault();
        rotatePreset(event.shiftKey ? -15 : 15);
        return;
      }
      if (tool !== "select" || !selected) return;
      // Área selecionada: R gira, WASD/setas movem (Shift = passo maior).
      if (layout.areas.some((a) => a.id === selected)) {
        if (key === "r") {
          event.preventDefault();
          rotateAreaBy(selected, event.shiftKey ? -15 : 15);
          return;
        }
        const step = event.shiftKey ? 2 : 0.5;
        const delta = { w: [0, -step], arrowup: [0, -step], s: [0, step], arrowdown: [0, step], a: [-step, 0], arrowleft: [-step, 0], d: [step, 0], arrowright: [step, 0] }[key];
        if (!delta) return;
        event.preventDefault();
        changeArea(selected, (a) => moveArea(a.points, delta[0], delta[1]));
        return;
      }
      const kanban = layout.kanbans.find((item) => item.id === selected);
      if (!kanban) return;
      if (key === "r") {
        event.preventDefault();
        rotateKanban(selected, event.shiftKey ? -15 : 15);
        setNotice(`Rotação: ${((kanban.rotation || 0) + (event.shiftKey ? -15 : 15) + 360) % 360}°`);
        return;
      }
      const step = event.shiftKey ? 1 : 0.25;
      const moves = {
        w: [0, -step], arrowup: [0, -step],
        s: [0, step], arrowdown: [0, step],
        a: [-step, 0], arrowleft: [-step, 0],
        d: [step, 0], arrowright: [step, 0],
      };
      const move = moves[key];
      if (!move) return;
      event.preventDefault();
      // não deixa o teclado pôr o kanban em cima de outro, de uma estação ou de um caminho
      const blocked = collisionAt({ ...kanban, x: kanban.x + move[0], z: kanban.z + move[1] }, layout);
      if (blocked) {
        const names = { kanban: "em cima do", area: "dentro da estação", path: "bloqueando o caminho" };
        return setNotice(`Não cabe ali (${names[blocked.kind]} ${blocked.id}).`);
      }
      setLayout((previous) => ({
        ...previous,
        kanbans: previous.kanbans.map((item) =>
          item.id === selected ? { ...item, x: item.x + move[0], z: item.z + move[1] } : item,
        ),
      }));
      setNotice(`Kanban movido · X ${(kanban.x + move[0]).toFixed(2)} · Z ${(kanban.z + move[1]).toFixed(2)} m`);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  // O handler fica atualizado porque rotateKanban (useHangarActions) muda de identidade a cada render; envolvê-lo em useCallback deixaria R/WASD desatualizados.
  }, [enabled, layout, rotateKanban, selected, setNotice, tool, viewOnly]); // eslint-disable-line react-hooks/exhaustive-deps
}
