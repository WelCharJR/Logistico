import { useEffect, useMemo, useRef, useState } from "react";
import { pathTypes } from "../domain/constants.js";
import { hallBounds, sanitizeHall } from "../domain/hangar/hallSize.js";
import { orientedRect, stationObstacle } from "../domain/hangar/stationLayout.js";
import { STATUS } from "../domain/stock/stock.js";
import { samplePath } from "../scene/hangar/buildDrawn.js";
import { ROUTE, buildGrid, rankKanbans, routeSteps } from "../scene/nav/route.js";

// ---------- GPS (demonstração) ----------
// A localização é simulada: começa na entrada do hangar e pode ser trocada clicando no chão.
const DEMO_SPEED = 3; // a caminhada anima 3x mais rápido que o passo real

export function useHangarNav({ layout, kanbanPositions, query, searchGroups, pickResult, setSelected, setHallOpen, setNotice, focusRef }) {
  const [navOpen, setNavOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [me, setMe] = useState(null);
  const [picking, setPicking] = useState(false);
  const [destId, setDestId] = useState(null);
  const [walk, setWalk] = useState(null);
  const [walked, setWalked] = useState(0);
  const skipFitRef = useRef(false); // na chegada a câmera vai até a caixa, sem reenquadrar a rota
  // GPS: a cena lê rota/posição/caminhada daqui a cada quadro.
  const navRef = useRef({});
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

  return {
    navRef,
    navOpen,
    setNavOpen,
    openNav,
    closeNav,
    locating,
    me,
    picking,
    setPicking,
    ranked,
    destination,
    setDestId,
    steps,
    walk,
    setWalk,
    walked,
    startWalk,
    grid,
    stockByKanban,
    skipped,
    targetArea,
    navTerm,
  };
}
