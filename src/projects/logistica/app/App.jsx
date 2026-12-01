import { useEffect, useMemo, useRef, useState } from "react";
import "../styles/index.css";
import { COLS, KEY, ROWS, pathTypes } from "../domain/constants.js";
import { emptySlots, loadLayout } from "../domain/hangar/layout.js";
import { devDataset } from "../dev/worstCase.js";
import { collisionAt } from "../domain/hangar/placement.js";
import { emptyHistory, record as recordHistory, redo as redoHistory, undo as undoHistory } from "../domain/history/history.js";
import { loadMemory, pushRecent, saveMemory, toggleFav } from "../domain/search/searchMemory.js";
import DevDataToggle from "../dev/DevDataToggle.jsx";
import { overviewFor, useHangarScene } from "../scene/hangar/useHangarScene.js";
import { hallBounds, sanitizeHall } from "../domain/hangar/hallSize.js";
import { AIRCRAFT, AREA_TYPES, clampCenter, fitAreaToStation, moveArea, orientedRect, presetSize, rectPoints, rotateArea, stationObstacle } from "../domain/hangar/stationLayout.js";
import AreaPresetCard from "../ui/hangar/AreaPresetCard.jsx";
import { stationDefaults, stationState, STATION_STATUS } from "../domain/stations/stationStatus.js";
import { ROUTE, buildGrid, rankKanbans, routeSteps } from "../scene/nav/route.js";
import NavCard from "../ui/hangar/NavCard.jsx";
import { STATUS, alertBadge, demoStock, groupResults, stockAlertsCached, slotStatus } from "../domain/stock/stock.js";
import { List } from "lucide-react";
import { demoHangar } from "../domain/demo/demoContents.js";
import { demoAreas } from "../domain/demo/demoAreas.js";
import { samplePath } from "../scene/hangar/buildDrawn.js";
import HallSizeCard from "../ui/hangar/HallSizeCard.jsx";
import TopBar from "../ui/shell/TopBar.jsx";
import { DAY_MODES } from "../scene/core/dayNight.js";
import ScenePanel from "../ui/shell/ScenePanel.jsx";
import KanbanModal from "../ui/hangar/KanbanModal.jsx";
import KpiCards from "../ui/shell/KpiCards.jsx";
import DetailCard from "../ui/hangar/DetailCard.jsx";
import ListCard from "../ui/hangar/ListCard.jsx";
import TrackCard from "../ui/hangar/TrackCard.jsx";
import InventoryDrawer from "../ui/inventory/InventoryDrawer.jsx";

export default function Logistica() {
  const canvas = useRef(null);
  // ?data=worst|empty|one|many (só em desenvolvimento): dados de teste no lugar do layout salvo
  const [devData] = useState(devDataset);
  const [layout, setLayout] = useState(() => devData?.layout || loadLayout());
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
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
  const [viewOnly, setViewOnly] = useState(false);
  const viewOnlyRef = useRef(false);
  const [showStructure, setShowStructure] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const layerRefs = useRef({});
  const zoomRef = useRef(() => {});
  const focusRef = useRef(() => {});
  const viewRef = useRef(null);
  const [query, setQuery] = useState("");
  // Material escolhido na lista da busca: a busca passa a ser exata (só esse código), e não as
  // sugestões parecidas que apareciam enquanto digitava.
  const [pickedCode, setPickedCode] = useState(null);
  const changeQuery = (value) => {
    setQuery(value);
    setPickedCode(null);
  };
  const [inspectedKanban, setInspectedKanban] = useState(null);
  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [focusedSlotId, setFocusedSlotId] = useState(null);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  // Gaveta de materiais ou janela do kanban abertas: a cena fica congelada atrás (desfocada),
  // sem redesenhar a cada quadro, para digitar sem travar.
  const overlayRef = useRef(false);
  overlayRef.current = inventoryOpen || !!inspectedKanban;
  const [hallOpen, setHallOpen] = useState(false);
  const resetView = () => {
    const view = overviewFor(layout.hall);
    focusRef.current(view.x, view.z, view.radius, view.angle);
  };
  const applyHall = (size) => {
    viewRef.current = { reset: true }; // a cena é recriada já enquadrando o novo tamanho
    setLayout((p) => ({ ...p, hall: sanitizeHall(size) }));
    setHallOpen(false);
    setNotice(`Hangar redimensionado para ${size.width} × ${size.depth} m.`);
  };
  const marksRef = useRef(new Set());
  // Pedido para abrir uma caixa no 3D (resultado da busca); a cena atende no próximo quadro.
  const openSlotRef = useRef(null);
  // Kanban selecionado: a cena nunca esmaece essa estante.
  const selectedRef = useRef(null);
  // Estação pronta escolhida na ferramenta de área: { type, aircraft, angle } (null = desenhar livre).
  const [areaPreset, setAreaPreset] = useState({ type: "fuselage", aircraft: "kc390", angle: 0 });
  const presetRef = useRef(null);
  // Dia e noite (dia, noite ou ciclo) e timelapse da montagem de uma estação.
  const [dayMode, setDayMode] = useState("day");
  // Tela limpa: a ajuda abre sozinha só na primeira visita; a lista fica recolhida até pedir.
  const [helpOpen, setHelpOpen] = useState(() => {
    try {
      return !localStorage.getItem("logistico:help-seen");
    } catch {
      return false;
    }
  });
  const closeHelp = () => {
    setHelpOpen(false);
    try {
      localStorage.setItem("logistico:help-seen", "1");
    } catch {
      /* navegador sem armazenamento: só fecha */
    }
  };
  const [listOpen, setListOpen] = useState(false);
  const dayModeRef = useRef("day");
  dayModeRef.current = dayMode;
  const timelapseRef = useRef(null);
  const [timelapse, setTimelapse] = useState(null); // { id, progress }
  // GPS: a cena lê rota/posição/caminhada daqui a cada quadro.
  const navRef = useRef({});
  const term = query.trim().toLocaleLowerCase();
  const exact = pickedCode && query.trim().toUpperCase() === pickedCode.toUpperCase();
  const searchResults = term
    ? layout.kanbans.flatMap((k) =>
        (k.slots || [])
          .filter((s) => s.code && (exact ? s.code.toUpperCase() === pickedCode.toUpperCase() : (s.code + " " + s.name).toLocaleLowerCase().includes(term)))
          .map((s) => ({ kanban: k, slot: s })),
      )
    : [];
  // Busca agrupada por kanban, com a situação do estoque (cheio, acabando, acabou, sem informação).
  const searchGroups = groupResults(searchResults);
  // Pinos no 3D: kanban selecionado + kanbans com resultado da busca.
  selectedRef.current = selected;
  marksRef.current = new Set([selected, ...searchResults.map((r) => r.kanban.id)].filter((id) => layout.kanbans.some((k) => k.id === id)));
  // Raio-X da busca: kanbans e caixas com o material (a cena deixa o resto translúcido).
  const xrayKey = searchResults.map((r) => r.kanban.id + "|" + r.slot.id + ":" + slotStatus(r.slot).status).sort().join(",");
  const xrayRef = useRef(null);
  if ((xrayRef.current?.key || "") !== xrayKey)
    xrayRef.current = xrayKey
      ? { key: xrayKey, kanbans: new Set(searchResults.map((r) => r.kanban.id)), slots: new Map(searchResults.map((r) => [r.kanban.id + "|" + r.slot.id, slotStatus(r.slot).status])) }
      : null;
  // Buscas recentes e favoritos (no navegador).
  const [searchMemory, setSearchMemory] = useState(loadMemory);
  useEffect(() => saveMemory(searchMemory), [searchMemory]);
  const kanbanPositions = layout.kanbans.map(({ id, x, z, rotation }) => id + ":" + x + ":" + z + ":" + (rotation || 0)).join("|");

  // ---------- GPS (demonstração) ----------
  // A localização é simulada: começa na entrada do hangar e pode ser trocada clicando no chão.
  const DEMO_SPEED = 3; // a caminhada anima 3x mais rápido que o passo real
  const [navOpen, setNavOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [me, setMe] = useState(null);
  const [picking, setPicking] = useState(false);
  const [destId, setDestId] = useState(null);
  const [walk, setWalk] = useState(null);
  const [walked, setWalked] = useState(0);
  const skipFitRef = useRef(false); // na chegada a câmera vai até a caixa, sem reenquadrar a rota
  const hall = sanitizeHall(layout.hall);
  // Estradas de pessoas: o GPS prefere andar nelas (as rotas logísticas são das empilhadeiras).
  const stationsKey = JSON.stringify(layout.areas.map((a) => [a.points, a.type, a.aircraft]));
  const roadsKey = JSON.stringify(layout.paths.filter((p) => p.type === "pedestrian").map((p) => [p.points, p.width]));
  const grid = useMemo(() => {
    const roads = layout.paths
      .filter((p) => p.type === "pedestrian" && p.points?.length >= 2)
      .map((p) => ({ points: samplePath(p.points).map(({ x, z }) => ({ x, z })), width: p.width || pathTypes.pedestrian.width }));
    // estações (gabarito + peça) também são obstáculos: o GPS contorna
    const stations = layout.areas.map(stationObstacle).filter(Boolean);
    return buildGrid(hallBounds(hall), [...layout.kanbans, ...stations], roads);
  }, [kanbanPositions, roadsKey, stationsKey, hall.width, hall.depth]); // eslint-disable-line react-hooks/exhaustive-deps
  // Com uma busca ativa, o destino é o kanban mais perto que tem o material.
  // Situação do produto em cada kanban (o melhor, se o kanban tiver mais de um código que bate).
  const stockByKanban = new Map();
  for (const g of searchGroups)
    if (!stockByKanban.has(g.kanban.id) || STATUS[g.stock.status].order < STATUS[stockByKanban.get(g.kanban.id)].order)
      stockByKanban.set(g.kanban.id, g.stock.status);
  // GPS vai só onde tem o produto; "sem informação" só se nenhum tiver; onde acabou fica de fora.
  const available = [...stockByKanban].filter(([, st]) => st === "full" || st === "ok" || st === "low").map(([id]) => id);
  const uncertain = [...stockByKanban].filter(([, st]) => st === "unknown").map(([id]) => id);
  const hitIds = available.length ? available : uncertain;
  const skipped = [...stockByKanban].filter(([id]) => !hitIds.includes(id)).map(([id, st]) => ({ id, status: st }));
  // Destino pode ser uma estação (botão "Rota até a estação" no card da área).
  const [navTarget, setNavTarget] = useState(null);
  const targetArea = navTarget ? layout.areas.find((a) => a.id === navTarget) : null;
  const navTerm = !targetArea && stockByKanban.size ? query.trim() : "";
  const candidatesKey = targetArea ? "a:" + targetArea.id + JSON.stringify(targetArea.points) : navTerm ? "q:" + hitIds.join("|") : "";
  const ranked = useMemo(() => {
    if (!navOpen || !me || locating) return [];
    if (targetArea) {
      // chega pelo meio de um dos lados, por fora da faixa zebrada
      const r = orientedRect(targetArea.points);
      const c = Math.cos(r.angle),
        s = Math.sin(r.angle);
      const side = (u, v) => ({ x: r.cx + u * c - v * s, z: r.cz + u * s + v * c });
      const access = [side(r.length / 2 + 1, 0), side(-r.length / 2 - 1, 0), side(0, r.width / 2 + 1), side(0, -r.width / 2 - 1)];
      return rankKanbans(grid, me, [{ id: targetArea.id, x: r.cx, z: r.cz, access }]);
    }
    const pool = navTerm ? layout.kanbans.filter((k) => hitIds.includes(k.id)) : layout.kanbans;
    return rankKanbans(grid, me, pool);
  }, [navOpen, me, locating, grid, candidatesKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const destination = ranked.find((r) => r.id === destId) || ranked[0] || null;
  const steps = useMemo(() => (destination ? routeSteps(destination) : []), [destination]);
  const entrance = () => {
    const b = hallBounds(hall);
    return { x: b.maxX - 9, z: b.maxZ - 2.5 }; // abertura da mureta, no canto direito da frente
  };
  const openNav = (areaId = null) => {
    setNavTarget(areaId);
    setDestId(null);
    setHallOpen(false);
    setNavOpen(true);
    setWalk(null);
    setLocating(true);
    // "Procurando sinal": um instante de espera deixa a demonstração com cara de GPS.
    setTimeout(() => {
      setMe((prev) => prev || entrance());
      setLocating(false);
    }, 1200);
  };
  const closeNav = () => {
    setNavTarget(null);
    setNavOpen(false);
    setPicking(false);
    setWalk(null);
    setDestId(null);
  };
  const fitRoute = (points) => {
    const xs = points.map((p) => p.x),
      zs = points.map((p) => p.z);
    const extent = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    focusRef.current((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...zs) + Math.min(...zs)) / 2, Math.min(70, Math.max(24, extent * 1.75)), 0.63);
  };
  const startWalk = () => {
    if (!destination) return;
    setPicking(false);
    setWalked(0);
    setWalk({ startedAt: performance.now(), speed: ROUTE.walkSpeed * DEMO_SPEED });
  };
  const arrive = () => {
    if (!destination) return;
    const end = destination.points[destination.points.length - 1];
    const kanban = layout.kanbans.find((k) => k.id === destination.id);
    setWalk(null);
    skipFitRef.current = true;
    setMe({ x: end.x, z: end.z });
    setDestId(destination.id);
    // Chegou: com busca ativa, já abre a caixa do material; senão, aproxima do kanban.
    if (targetArea) {
      const r = orientedRect(targetArea.points);
      focusRef.current(r.cx, r.cz, Math.max(16, r.length * 1.3), 0.63);
      setNotice("Você chegou à estação " + (targetArea.name || targetArea.id));
      return;
    }
    const hit = searchGroups.find((g) => g.kanban.id === destination.id); // caixa com material, se houver
    if (hit) pickResult(hit.kanban, hit.slot);
    else if (kanban) focusRef.current(kanban.x, kanban.z, 11, ((kanban.rotation || 0) * Math.PI) / 180);
    setNotice("Você chegou ao " + destination.id + (hit ? " · caixa " + hit.slot.id : ""));
  };
  navRef.current = {
    me: navOpen && !locating ? me : null,
    route: navOpen && destination ? destination.points : null,
    segments: navOpen && destination ? destination.segments : null,
    walk: navOpen ? walk : null,
    picking: navOpen && picking,
    onPick: (point) => {
      setMe(point);
      setPicking(false);
      setWalk(null);
    },
    onProgress: setWalked,
    onArrive: arrive,
  };
  // Destino novo: marca o kanban (pino) e enquadra a rota inteira.
  useEffect(() => {
    if (!navOpen || !destination || walk) return;
    setSelected(destination.id);
    if (skipFitRef.current) skipFitRef.current = false;
    else fitRoute(destination.points);
  }, [navOpen, destination?.id, me]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- desfazer / refazer ----------
  // Toda mudança do layout entra no histórico (mudanças seguidas e rápidas viram um passo só).
  const historyRef = useRef(emptyHistory());
  const [, bumpHistory] = useState(0);
  const prevLayoutRef = useRef(layout);
  const skipHistoryRef = useRef(false);
  const layoutNowRef = useRef(layout);
  layoutNowRef.current = layout;
  useEffect(() => {
    const prev = prevLayoutRef.current;
    prevLayoutRef.current = layout;
    if (prev === layout) return;
    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      return;
    }
    historyRef.current = recordHistory(historyRef.current, prev, Date.now());
    bumpHistory((n) => n + 1);
  }, [layout]);
  const stepHistory = (direction) => {
    const result = (direction < 0 ? undoHistory : redoHistory)(historyRef.current, layoutNowRef.current);
    if (!result) return setNotice(direction < 0 ? "Nada para desfazer." : "Nada para refazer.");
    historyRef.current = result.history;
    skipHistoryRef.current = true;
    setLayout(result.layout);
    bumpHistory((n) => n + 1);
    setNotice(direction < 0 ? "Desfeito (Ctrl+Y refaz)." : "Refeito.");
  };
  const stepHistoryRef = useRef(stepHistory);
  stepHistoryRef.current = stepHistory;

  // Salva no navegador com um pequeno atraso: digitando, grava uma vez quando você para, e não a
  // cada letra (com muitos kanbans o layout inteiro pesa para gravar). Fechar a página grava na hora.
  useEffect(() => {
    if (devData) return; // dados de teste nunca sobrescrevem o layout salvo
    const save = () => localStorage.setItem(KEY, JSON.stringify(layout));
    const timer = setTimeout(save, 400);
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [layout]); // eslint-disable-line react-hooks/exhaustive-deps
  // saindo da tela (ex.: trocar de projeto no portfólio): grava o que ainda estava esperando
  useEffect(
    () => () => {
      if (!devData) localStorage.setItem(KEY, JSON.stringify(layoutNowRef.current));
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useHangarScene({
    canvas,
    layout,
    kanbanPositions,
    selectedId: selected,
    showStructure,
    showGrid,
    refs: {
      toolRef,
      draftRef,
      pathTypeRef,
      snapRef,
      layerRefs,
      clearPreviewRef,
      zoomRef,
      focusRef,
      viewRef,
      viewOnlyRef,
      marksRef,
      openSlotRef,
      navRef,
      selectedRef,
      presetRef,
      dayModeRef,
      timelapseRef,
      xrayRef,
      overlayRef,
    },
    setters: {
      setLayout,
      setSelected,
      setSelectedSlotId,
      setNotice,
      setDraft,
      setCursorWorld,
      setCursorScreen,
    },
  });

  const addKanban = () => {
    if (viewOnly) return;
    const enteredName = window.prompt("Nome do kanban (deixe vazio para usar o nome genérico):", "");
    if (enteredName === null) return;
    const name = enteredName.trim() || "Novo kanban";
    const id = "K-" + String(Date.now()).slice(-4);
    setLayout((p) => ({
      ...p,
      kanbans: [...p.kanbans, { id, name, x: 0, z: 0, rotation: 0, slots: emptySlots() }],
    }));
    setSelected(id);
    setNotice("Kanban adicionado. Arraste-o para o local desejado.");
  };
  const rotateKanban = (id, delta) => {
    if (viewOnly) return;
    setLayout((p) => ({ ...p, kanbans: p.kanbans.map((k) => k.id === id ? { ...k, rotation: ((k.rotation || 0) + delta + 360) % 360 } : k) }));
  };
  const exportBackup = () => {
    const backup = { format: "hangar-logistica", version: 1, exportedAt: new Date().toISOString(), layout };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "backup-hangar-" + new Date().toISOString().slice(0, 10) + ".json";
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Backup do hangar exportado.");
  };
  const importBackup = async (file) => {
    if (viewOnly) return;
    try {
      const backup = JSON.parse(await file.text());
      const data = backup?.format === "hangar-logistica" && backup?.version === 1 ? backup.layout : null;
      const valid = data && Array.isArray(data.kanbans) && Array.isArray(data.areas) && Array.isArray(data.paths)
        && data.kanbans.every((k) => typeof k.id === "string" && typeof k.name === "string" && Number.isFinite(k.x) && Number.isFinite(k.z) && Array.isArray(k.slots) && k.slots.length === 60);
      if (!valid) throw new Error("Arquivo inválido");
      viewRef.current = { reset: true };
      setLayout({ ...data, hall: sanitizeHall(data.hall), kanbans: data.kanbans.map((k) => ({ ...k, rotation: Number(k.rotation) || 0 })) });
      setSelected(null);
      setInspectedKanban(null);
      setNotice("Backup restaurado. Os dados foram salvos neste navegador.");
    } catch {
      setNotice("Não foi possível restaurar o arquivo. Escolha um backup JSON do hangar.");
    }
  };
  const openKanban = (id, slotId = null) => {
    const k = layout.kanbans.find((item) => item.id === id);
    if (!k) return;
    setSelected(id);
    setInspectedKanban(id);
    setSelectedSlotId(slotId || k.slots?.find((s) => s.code)?.id || k.slots?.[0]?.id || null);
    setFocusedSlotId(slotId);
    focusRef.current(k.x, k.z, 9, (k.rotation || 0) * Math.PI / 180);
  };
  const updateSlot = (field, value) => {
    if (viewOnly) return;
    setLayout((p) => ({
      ...p,
      kanbans: p.kanbans.map((k) =>
        k.id !== inspectedKanban
          ? k
          : {
              ...k,
              slots: k.slots.map((slot) =>
                slot.id !== selectedSlotId
                  ? slot
                  : {
                      ...slot,
                      // "check": só registra a conferência. qty/min/capacity são números;
                      // mudar a quantidade também conta como conferência (alguém olhou a caixa).
                      ...(field === "check"
                        ? { checkedAt: new Date().toISOString() }
                        : field === "qty"
                          ? { qty: Math.max(0, Number(value) || 0), checkedAt: new Date().toISOString() }
                          : field === "min" || field === "capacity"
                            ? { [field]: value === "" ? undefined : Math.max(field === "capacity" ? 1 : 0, Number(value) || 0) }
                            : { [field]: value }),
                      // caixa nova (sem código ainda) começa cheia; uma que acabou continua em 0
                      ...((field === "code" || field === "name") && value && !slot.code
                        ? { qty: 10, checkedAt: new Date().toISOString() }
                        : {}),
                    },
              ),
            },
      ),
    }));
  };
  const addItem = (item) => {
    if (viewOnly) return;
    const kanban = layout.kanbans.find((k) => k.id === item.kanbanId);
    const slot = kanban?.slots.find((s) => item.slotId ? s.id === item.slotId && !s.code : !s.code);
    if (!slot) { setNotice("Kanban sem caixas livres."); return; }
    setLayout((p) => ({ ...p, kanbans: p.kanbans.map((k) => k.id !== kanban.id ? k : { ...k, slots: k.slots.map((s) => s.id !== slot.id ? s : { ...s, code: item.code, name: item.name, qty: item.qty, unit: item.unit, checkedAt: new Date().toISOString() }) }) }));
    setNotice(item.code + " adicionado em " + kanban.id + " · " + slot.id);
  };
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
  const renameKanban = (id, name) => {
    if (viewOnly) return;
    setLayout((p) => ({ ...p, kanbans: p.kanbans.map((k) => k.id === id ? { ...k, name } : k) }));
  };
  const removeItem = (kanbanId, slotId) => {
    if (viewOnly) return;
    setLayout((p) => ({ ...p, kanbans: p.kanbans.map((k) => k.id !== kanbanId ? k : { ...k, slots: k.slots.map((s) => s.id !== slotId ? s : { ...s, code: "", name: "", qty: 0, unit: "un" }) }) }));
  };
  const inspected = layout.kanbans.find((k) => k.id === inspectedKanban);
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
  const closeKanban = () => {
    setInspectedKanban(null);
    setFocusedSlotId(null);
    resetView();
  };
  const setPathWidth = (id, width) => {
    if (viewOnly) return;
    setLayout((p) => ({ ...p, paths: p.paths.map((x) => (x.id === id ? { ...x, width } : x)) }));
  };

  const toggleViewOnly = () => {
    const next = !viewOnly;
    viewOnlyRef.current = next;
    setViewOnly(next);
    if (next) {
      toolRef.current = "select";
      setTool("select");
      draftRef.current = [];
      setDraft([]);
      setCursorWorld(null);
      setCursorScreen(null);
      clearPreviewRef.current();
    }
  };

  useEffect(() => {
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
  }, [layout, rotateKanban, selected, setNotice, tool, viewOnly]);

  useEffect(() => {
    if (focusedSlotId)
      document
        .getElementById("slot-" + focusedSlotId)
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focusedSlotId, inspectedKanban]);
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
  const toggleLayer = (name, setter, value) => {
    if (layerRefs.current[name]) layerRefs.current[name].visible = !value;
    setter(!value);
  };
  const pickResult = (kanban, slot) => {
    document.activeElement?.blur?.();
    if (query.trim()) setSearchMemory((m) => ({ ...m, recent: pushRecent(m.recent, slot.code || query) }));
    // a busca fica só com o material escolhido (raio-X e pinos param de marcar os parecidos)
    if (slot.code) {
      setQuery(slot.code);
      setPickedCode(slot.code);
    }
    // Voa até a estante e abre a caixa no 3D; a janela do kanban fica no botão "Ampliar e ver caixas".
    setSelected(kanban.id);
    setSelectedSlotId(slot.id);
    setFocusedSlotId(slot.id);
    openSlotRef.current = { kanbanId: kanban.id, slotId: slot.id };
    // Mira na prateleira da caixa e chega perto, olhando de cima para dentro dela.
    const row = Math.max(0, ROWS.indexOf(slot.id.split("-")[0]));
    const shelfY = 0.51 + (ROWS.length - 1 - row) * 0.52;
    // Centraliza na coluna da caixa (a estante tem 5,4 m de largura).
    const rotation = (kanban.rotation || 0) * Math.PI / 180;
    const column = Number(slot.id.split("-")[1]) || 1;
    const offset = (column - 1 - (COLS - 1) / 2) * 0.5;
    focusRef.current(kanban.x + offset * Math.cos(rotation), kanban.z - offset * Math.sin(rotation), 5.5, rotation, shelfY);
    setNotice(slot.code + " · " + kanban.id + " · caixa " + slot.id);
  };
  // Seleciona pela lista e leva a câmera até o item.
  const pickFromList = (id) => {
    setSelected(id);
    const kanban = layout.kanbans.find((k) => k.id === id);
    const shape = layout.areas.find((a) => a.id === id) || layout.paths.find((p) => p.id === id);
    if (kanban) {
      setSelectedSlotId(kanban.slots.find((s) => s.code)?.id || null);
      focusRef.current(kanban.x, kanban.z, 24, 0.63);
      setNotice(kanban.name + " · dois cliques na estante para aproximar");
    } else if (shape?.points.length) {
      const cx = shape.points.reduce((sum, p) => sum + p.x, 0) / shape.points.length;
      const cz = shape.points.reduce((sum, p) => sum + p.z, 0) / shape.points.length;
      focusRef.current(cx, cz, 30, 0.63);
    }
  };
  return (
    <div className={viewOnly ? "log-app log-view-only" : "log-app"}>
      <TopBar
        query={query}
        onQuery={changeQuery}
        searchResults={searchResults}
        searchGroups={searchGroups}
        onPickResult={pickResult}
        recent={searchMemory.recent}
        favs={searchMemory.favs}
        onToggleFav={(code) => setSearchMemory((m) => ({ ...m, favs: toggleFav(m.favs, code) }))}
        notice={notice}
        viewOnly={viewOnly}
        onToggleViewOnly={toggleViewOnly}
        showGrid={showGrid}
        showStructure={showStructure}
        onToggleGrid={() => toggleLayer("grid", setShowGrid, showGrid)}
        onToggleStructure={() => toggleLayer("structure", setShowStructure, showStructure)}
        dayMode={dayMode}
        onCycleDayMode={() => setDayMode((m) => DAY_MODES[(DAY_MODES.indexOf(m) + 1) % DAY_MODES.length])}
        onAddKanban={addKanban}
        onOpenInventory={() => setInventoryOpen(true)}
        onOpenHall={() => {
          setHallOpen((open) => !open);
          setNavOpen(false);
        }}
        hallOpen={hallOpen}
        onOpenNav={() => (navOpen ? closeNav() : openNav())}
        navOpen={navOpen}
        badge={alertBadge(stockAlertsCached(layout.kanbans))}
        kpiPanel={<KpiCards layout={layout} panel />}
        helpOpen={helpOpen}
        onToggleHelp={() => (helpOpen ? closeHelp() : setHelpOpen(true))}
      />
      <ScenePanel
        canvasRef={canvas}
        viewOnly={viewOnly}
        tool={tool}
        pathType={pathType}
        snapToGrid={snapToGrid}
        draft={draft}
        cursorWorld={cursorWorld}
        cursorScreen={cursorScreen}
        onChooseTool={chooseTool}
        onChoosePathType={choosePathType}
        onToggleSnap={toggleSnap}
        onFinish={finishDrawing}
        onCancel={cancelDrawing}
        onZoom={(amount) => zoomRef.current(amount)}
        onResetView={() => resetView()}
        showKeyHelp={!viewOnly && !!selected && tool === "select"}
        onUndo={() => stepHistory(-1)}
        onRedo={() => stepHistory(1)}
        canUndo={historyRef.current.past.length > 0}
        canRedo={historyRef.current.future.length > 0}
      />
      <div className="log-cards">
        <DetailCard
          layout={layout}
          selected={selected}
          viewOnly={viewOnly}
          selectedSlotId={selectedSlotId}
          onClose={() => setSelected(null)}
          onRenameKanban={renameKanban}
          onRotateKanban={rotateKanban}
          onOpenKanban={openKanban}
          onPathWidth={setPathWidth}
          onUpdateArea={updateArea}
          onRotateArea={rotateAreaBy}
          onFitArea={fitArea}
          onRouteToArea={(id) => openNav(id)}
          timelapse={timelapse}
          onTimelapse={startTimelapse}
          onStopTimelapse={stopTimelapse}
          onRemove={removeSelected}
          showHelp={helpOpen}
          onCloseHelp={closeHelp}
        />
        {layout.kanbans.some((k) => k.id === selected) && <TrackCard layout={layout} selected={selected} selectedSlotId={selectedSlotId} onOpenKanban={openKanban} />}
        {listOpen ? (
          <ListCard layout={layout} selected={selected} onPick={pickFromList} onClose={() => setListOpen(false)} />
        ) : (
          <button className="log-card log-list-pill" onClick={() => setListOpen(true)} title="Abrir a lista de kanbans, áreas e caminhos">
            <List size={16} /> Lista
            <small>
              {layout.kanbans.length} {layout.kanbans.length === 1 ? "kanban" : "kanbans"} · {layout.areas.length} {layout.areas.length === 1 ? "área" : "áreas"}
            </small>
          </button>
        )}
      </div>
      {navOpen && (
        <NavCard
          locating={locating}
          me={me}
          picking={picking}
          ranked={ranked}
          destination={destination}
          steps={steps}
          walking={!!walk}
          walked={walked}
          searchTerm={navTerm}
          hasRoads={grid.hasRoads}
          stockOf={(id) => stockByKanban.get(id)}
          skipped={skipped}
          kanbanName={(id) => (layout.kanbans.find((k) => k.id === id) || layout.areas.find((a) => a.id === id))?.name || ""}
          title={targetArea ? "Rota até a estação" : null}
          onPickPosition={() => setPicking((p) => !p)}
          onChooseDestination={(id) => setDestId(id)}
          onStart={startWalk}
          onStop={() => setWalk(null)}
          onClose={closeNav}
        />
      )}
      {tool === "area" && !viewOnly && (
        <AreaPresetCard
          preset={areaPreset}
          onChoose={(next) => {
            setAreaPreset(next ? { angle: areaPreset?.angle || 0, ...next } : null);
            draftRef.current = [];
            setDraft([]);
            clearPreviewRef.current();
          }}
          onRotate={rotatePreset}
          onClose={() => chooseTool("select")}
        />
      )}
      {hallOpen && !viewOnly && <HallSizeCard layout={layout} onApply={applyHall} onClose={() => setHallOpen(false)} />}
      {inventoryOpen && (
        <InventoryDrawer
          layout={layout}
          viewOnly={viewOnly}
          onClose={() => setInventoryOpen(false)}
          onAddItem={addItem}
          onRemoveItem={removeItem}
          onExportBackup={exportBackup}
          onImportBackup={importBackup}
          onDemoAreas={() => {
            const examples = demoAreas(hallBounds(layout.hall)).filter((a) => !layout.areas.some((b) => b.id === a.id));
            if (!examples.length) return setNotice("As estações de exemplo já estão no hangar.");
            setLayout((p) => ({ ...p, areas: [...p.areas, ...examples] }));
            setInventoryOpen(false);
            setSelected(examples[0].id);
            setNotice("Estações de exemplo criadas: fuselagem do KC-390 e montagem final do Super Tucano.");
          }}
          onDemoContents={() => {
            setLayout((p) => ({ ...p, kanbans: demoHangar(p.kanbans) }));
            setSelected(null);
            setSelectedSlotId(null);
            setNotice("Conteúdo de exemplo aplicado em " + layout.kanbans.length + " kanbans. Busque MS21042 para ver os avisos.");
          }}
          onDemoStock={() => {
            setLayout((p) => ({ ...p, kanbans: demoStock(p.kanbans) }));
            setNotice("Estoque de exemplo aplicado: caixas cheias, acabando, vazias e sem conferência.");
          }}
          onOpenKanban={(id, slotId) => {
            setInventoryOpen(false);
            openKanban(id, slotId);
          }}
        />
      )}
      {inspected && (
        <KanbanModal
          inspected={inspected}
          viewOnly={viewOnly}
          selectedSlotId={selectedSlotId}
          focusedSlotId={focusedSlotId}
          onClose={closeKanban}
          onSelectSlot={setSelectedSlotId}
          onUpdateSlot={updateSlot}
        />
      )}
      {import.meta.env.DEV && <DevDataToggle current={devData?.key || null} />}
    </div>
  );
}
