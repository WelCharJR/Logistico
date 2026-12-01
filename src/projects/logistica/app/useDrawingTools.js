import { useRef, useState } from "react";
import { pathTypes } from "../domain/constants.js";
import { hallBounds } from "../domain/hangar/hallSize.js";
import { AIRCRAFT, AREA_TYPES, clampCenter, fitAreaToStation, moveArea, orientedRect, presetSize, rectPoints, rotateArea } from "../domain/hangar/stationLayout.js";
import { stationDefaults } from "../domain/stations/stationStatus.js";

// Ferramentas de desenho (áreas e caminhos), estações prontas, ajustes de área, malha e timelapse.
export function useDrawingTools({ layout, setLayout, setNotice, viewOnly, selected, setSelected, focusRef }) {
  const [tool, setTool] = useState("select");
  const [pathType, setPathType] = useState("pedestrian");
  const pathTypeRef = useRef("pedestrian");
  const [draft, setDraft] = useState([]);
  const [cursorWorld, setCursorWorld] = useState(null);
  const [cursorScreen, setCursorScreen] = useState(null);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const snapRef = useRef(false);
  const clearPreviewRef = useRef(() => {});
  const toolRef = useRef("select");
  const draftRef = useRef([]);
  // Estação pronta escolhida na ferramenta de área: { type, aircraft, angle } (null = desenhar livre).
  const [areaPreset, setAreaPreset] = useState({ type: "fuselage", aircraft: "kc390", angle: 0 });
  const presetRef = useRef(null);
  const timelapseRef = useRef(null);
  const [timelapse, setTimelapse] = useState(null); // { id, progress }

  // Área: nome, tipo de estação, aeronave e etapa da montagem.
  const updateArea = (id, patch) => {
    if (viewOnly) return;
    setLayout((p) => ({
      ...p,
      areas: p.areas.map((a) => {
        if (a.id !== id) return a;
        const next = { ...a, ...patch };
        // virou estação (ou trocou de tipo/aeronave): completa o que faltar com os valores típicos
        if (patch.type || patch.aircraft) {
          const d = stationDefaults(next.type || "generic", next.aircraft || "kc390");
          for (const [key, value] of Object.entries(d)) if (next[key] === undefined) next[key] = value;
          if (patch.type || !(a.materials || []).length) next.materials = d.materials || next.materials;
        }
        return next;
      }),
    }));
  };
  // ---------- áreas: estação pronta, mover, girar, ajustar ----------
  const placeArea = (center) => {
    if (viewOnly || !areaPreset) return;
    const [length, width] = presetSize(areaPreset.type, areaPreset.aircraft);
    const angle = (areaPreset.angle * Math.PI) / 180;
    const id = "A-" + String(Date.now()).slice(-5);
    const name = AREA_TYPES[areaPreset.type].label + " " + AIRCRAFT[areaPreset.aircraft].label;
    setLayout((p) => ({
      ...p,
      areas: [...p.areas, { id, name, type: areaPreset.type, aircraft: areaPreset.aircraft, ...stationDefaults(areaPreset.type, areaPreset.aircraft), points: rectPoints(center.x, center.z, length, width, angle) }],
    }));
    chooseTool("select");
    setSelected(id);
    setNotice("Estação colocada. Para mover, arraste a área (já selecionada) ou use WASD; R gira.");
  };
  const rotatePreset = (delta) => setAreaPreset((p) => (p ? { ...p, angle: (((p.angle + delta) % 360) + 360) % 360 } : p));
  // Mantém a área dentro do hangar depois de mover/girar.
  const keepInside = (points) => {
    const r = orientedRect(points);
    const c = clampCenter(r.cx, r.cz, r.length, r.width, r.angle, hallBounds(layout.hall));
    return moveArea(points, c.x - r.cx, c.z - r.cz);
  };
  const changeArea = (id, change) => {
    if (viewOnly) return;
    setLayout((p) => ({ ...p, areas: p.areas.map((a) => (a.id === id ? { ...a, points: keepInside(change(a)) } : a)) }));
  };
  const rotateAreaBy = (id, degrees) => changeArea(id, (a) => rotateArea(a.points, degrees));
  const fitArea = (id) => {
    changeArea(id, (a) => fitAreaToStation(a));
    setNotice("Área ajustada ao tamanho da estação.");
  };
  presetRef.current =
    tool === "area" && areaPreset && !viewOnly
      ? (() => {
          const [length, width] = presetSize(areaPreset.type, areaPreset.aircraft);
          return { length, width, angle: (areaPreset.angle * Math.PI) / 180, color: AREA_TYPES[areaPreset.type].color, onPlace: placeArea };
        })()
      : null;

  const chooseTool = (next) => {
    toolRef.current = next;
    setTool(next);
    draftRef.current = [];
    setDraft([]);
    setCursorWorld(null);
    setCursorScreen(null);
    clearPreviewRef.current();
    setNotice(
      next === "area"
        ? areaPreset
          ? "Escolha a estação no card e clique no chão para colocar. R gira."
          : "Clique no piso para marcar os vértices da área."
        : "Clique no piso para traçar o caminho.",
    );
  };
  const choosePathType = (next) => {
    pathTypeRef.current = next;
    setPathType(next);
    clearPreviewRef.current();
  };
  const finishDrawing = () => {
    if (viewOnly) return;
    const points = draftRef.current;
    if (toolRef.current === "area" && points.length >= 3) {
      const id = "A-" + String(Date.now()).slice(-4);
      setLayout((p) => ({
        ...p,
        areas: [...p.areas, { id, name: "Área " + (p.areas.length + 1), points }],
      }));
      setSelected(id);
      setNotice("Área adicionada: escolha a estação (fuselagem, asa, cauda…) no card ao lado.");
    } else if (toolRef.current === "path" && points.length >= 2) {
      const id = "R-" + String(Date.now()).slice(-4);
      const config = pathTypes[pathTypeRef.current];
      setLayout((p) => ({
        ...p,
        paths: [
          ...p.paths,
          {
            id,
            name:
              (pathTypeRef.current === "pedestrian" ? "Estrada " : "Rota logística ") +
              (p.paths.length + 1),
            type: pathTypeRef.current,
            points,
            width: config.width,
          },
        ],
      }));
      setSelected(id);
      setNotice("Caminho adicionado ao layout.");
    }
    draftRef.current = [];
    setDraft([]);
    setCursorWorld(null);
    setCursorScreen(null);
    clearPreviewRef.current();
    toolRef.current = "select";
    setTool("select");
  };
  const cancelDrawing = () => {
    draftRef.current = [];
    setDraft([]);
    setCursorWorld(null);
    setCursorScreen(null);
    clearPreviewRef.current();
    toolRef.current = "select";
    setTool("select");
  };
  const removeSelected = () => {
    if (viewOnly) return;
    setLayout((p) => ({
      ...p,
      areas: p.areas.filter((x) => x.id !== selected),
      paths: p.paths.filter((x) => x.id !== selected),
    }));
    setSelected(null);
  };
  const setPathWidth = (id, width) => {
    if (viewOnly) return;
    setLayout((p) => ({ ...p, paths: p.paths.map((x) => (x.id === id ? { ...x, width } : x)) }));
  };
  const toggleSnap = () => {
    snapRef.current = !snapRef.current;
    setSnapToGrid(snapRef.current);
  };
  // Timelapse: a câmera vai até a estação e a peça é montada de 0 a 100% em alguns segundos.
  const stopTimelapse = () => {
    timelapseRef.current = null;
    setTimelapse(null);
  };
  const startTimelapse = (id) => {
    const area = layout.areas.find((a) => a.id === id);
    if (!area) return;
    const r = orientedRect(area.points);
    focusRef.current(r.cx, r.cz, Math.max(16, r.length * 1.3), 0.63);
    const request = {
      id,
      ms: 14000,
      onTick: (progress) => setTimelapse((t) => (t && t.id === id ? { id, progress } : t)),
      onDone: () => {
        if (timelapseRef.current === request) timelapseRef.current = null;
        setTimelapse((t) => (t && t.id === id ? null : t));
      },
    };
    timelapseRef.current = request;
    setTimelapse({ id, progress: 0 });
    setNotice("Timelapse da montagem · " + (area.name || area.id));
  };

  return {
    // estado e setters que a cena e o modo visualização também usam
    tool,
    setTool,
    toolRef,
    pathType,
    pathTypeRef,
    draft,
    setDraft,
    draftRef,
    cursorWorld,
    setCursorWorld,
    cursorScreen,
    setCursorScreen,
    snapToGrid,
    snapRef,
    clearPreviewRef,
    areaPreset,
    setAreaPreset,
    presetRef,
    timelapse,
    timelapseRef,
    // ações
    chooseTool,
    choosePathType,
    finishDrawing,
    cancelDrawing,
    placeArea,
    rotatePreset,
    changeArea,
    rotateAreaBy,
    fitArea,
    updateArea,
    removeSelected,
    setPathWidth,
    toggleSnap,
    startTimelapse,
    stopTimelapse,
  };
}
