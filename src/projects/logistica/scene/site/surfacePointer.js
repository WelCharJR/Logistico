import { surfaceAt } from "../../domain/factory/siteSurfaces.js";
import { surfacesOf } from "../../domain/factory/surfaces.js";

// Arrasto de uma peça de terreno no pátio (parte do sitePointer): a peça não colide, então não há
// fantasma vermelho; o terreno é redesenhado com a peça deslocada na grade de 1 m
// (layer.previewSurface) e, ao soltar, onMoveSurface(id, { dx, dz }) grava na fábrica.
export function createSurfaceDrag(layer, { getFactory, call }) {
  const find = (id) => surfacesOf(getFactory()).find((s) => s.id === id);
  const lost = (d) => !find(d.id);
  return {
    // Peça sob o ponto do chão (rua primeiro, depois pista/taxiway, depois pavimento), ou null.
    at: (pt) => (pt ? surfaceAt(getFactory(), pt) : null),
    // Começo do arrasto: { id, from, delta }, só quando a peça sob o ponto é a selecionada
    // (selectedId); senão null e o arrasto gira a câmera.
    begin(pt, selectedId) {
      const id = pt && surfaceAt(getFactory(), pt);
      return id && id === selectedId ? { id, from: pt, delta: { dx: 0, dz: 0 }, shown: false } : null;
    },
    // Devolve false quando a peça sumiu da fábrica (apagada, desfeita): o arrasto acaba.
    move(d, pt) {
      if (lost(d)) {
        layer.previewSurface(null);
        return false;
      }
      if (!pt) return true;
      const delta = { dx: Math.round(pt.x - d.from.x) + 0, dz: Math.round(pt.z - d.from.z) + 0 };
      if (d.shown && delta.dx === d.delta.dx && delta.dz === d.delta.dz) return true;
      d.delta = delta;
      d.shown = true;
      layer.previewSurface(d.id, delta);
      return true;
    },
    end(d) {
      layer.previewSurface(null);
      if (lost(d) || (!d.delta.dx && !d.delta.dz)) return false;
      call("onMoveSurface", d.id, d.delta);
      return true;
    },
    cancel: () => layer.previewSurface(null),
    // R / Shift+R: só retângulos giram (rua não gira).
    rotatable: (id) => {
      const s = id && find(id);
      return !!s && s.kind !== "road";
    },
  };
}
