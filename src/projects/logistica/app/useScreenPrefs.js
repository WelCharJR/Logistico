import { useRef, useState } from "react";

// Preferências da tela: dia/noite, ajuda (abre sozinha só na primeira visita), lista recolhida e camadas.
export function useScreenPrefs() {
  const [dayMode, setDayMode] = useState("day");
  const dayModeRef = useRef("day");
  dayModeRef.current = dayMode;
  const [helpOpen, setHelpOpen] = useState(() => {
    try { return !localStorage.getItem("logistico:help-seen"); } catch { return false; }
  });
  const closeHelp = () => {
    setHelpOpen(false);
    try { localStorage.setItem("logistico:help-seen", "1"); } catch { /* navegador sem armazenamento: só fecha */ }
  };
  const [listOpen, setListOpen] = useState(false);
  const [showStructure, setShowStructure] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const layerRefs = useRef({});
  const toggleLayer = (name, setter, value) => {
    if (layerRefs.current[name]) layerRefs.current[name].visible = !value;
    setter(!value);
  };
  return { dayMode, setDayMode, dayModeRef, helpOpen, setHelpOpen, closeHelp, listOpen, setListOpen, showStructure, setShowStructure, showGrid, setShowGrid, layerRefs, toggleLayer };
}

// Liga/desliga guardado no navegador (preferência da tela). Sem armazenamento: só vale nesta visita.
export function useStoredToggle(key, initial = false) {
  const [on, setOn] = useState(() => {
    try {
      const v = localStorage.getItem(key);
      return v === null ? initial : v === "1";
    } catch {
      return initial;
    }
  });
  const toggle = () =>
    setOn((prev) => {
      try { localStorage.setItem(key, prev ? "0" : "1"); } catch { /* navegador sem armazenamento */ }
      return !prev;
    });
  return [on, toggle];
}
