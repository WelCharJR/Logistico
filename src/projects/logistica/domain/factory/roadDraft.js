// Rascunho puro de rua: { points: [[x, z]], closed, width }. Sem estado, cada função devolve um novo.
import { ROAD } from "./surfaces.js";

export const emptyDraft = () => ({ points: [], closed: false, width: ROAD.width });

export function draftAdd(d, pt) {
  if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.z)) return d;
  const { x, z } = pt;
  const p = [Math.round(x) + 0, Math.round(z) + 0];
  const last = d.points[d.points.length - 1];
  if (last && last[0] === p[0] && last[1] === p[1]) return d;
  return { ...d, points: [...d.points, p] };
}

export const draftUndo = (d) => ({ ...d, points: d.points.slice(0, -1) });

export const draftReady = (d) => d.points.length >= (d.closed ? 3 : 2);
