import { addBuilding as addBuildingTo, moveBuilding, removeBuilding, snapPose, updateBuilding } from "../domain/factory/site.js";
import { addRoad as addRoadTo, addSurface as addSurfaceTo, moveSurface as moveSurfaceIn, removeSurface as removeSurfaceFrom, updateSurface as updateSurfaceIn } from "../domain/factory/siteSurfaces.js";
import { MAX_SURFACES, SURFACE_KINDS, surfacesOf } from "../domain/factory/surfaces.js";
import { layoutOf } from "../domain/factory/factory.js";
import { isHangar } from "../domain/factory/buildingTypes.js";
import { minHallFor, sanitizeHall } from "../domain/hangar/hallSize.js";

export const SITE_NOTICES = {
  collision: "Não cabe aqui: precisa de 6 m livres em volta.",
  tooSmall: "Não dá para diminuir: há itens perto da borda.",
  last: "A fábrica precisa de pelo menos um hangar.",
  full: `O pátio já tem ${MAX_SURFACES} peças de terreno.`,
  ring: "O anel precisa de pelo menos 3 pontos.",
};

// "Pista criada", "Pavimento criado", "Cobertura 1 criada": o aviso concorda com o tipo.
const FEMININE = new Set(["runway", "taxiway", "dirt_runway", "pintura", "fabrica_moveis", "subestacao", "cobertura"]);

// Ações do pátio: cada uma usa as regras de domain/factory/site.js e grava pelo applySite (que
// registra o passo no histórico do pátio). Quando a regra recusa (null), mostra o aviso.
// Devolvem o id afetado (ou null quando nada mudou).
export function useSiteActions({ factory, applySite, setNotice }) {
  const find = (id) => factory.buildings.find((b) => b.id === id);
  const run = (next, notice, id) => {
    if (!next) {
      if (notice) setNotice(notice);
      return null;
    }
    applySite(next);
    return id;
  };

  // Prédio de qualquer tipo (hangar ou um dos outros), num lugar livre.
  const addBuilding = (type = "hangar") => {
    const { factory: next, id } = addBuildingTo(factory, type);
    applySite(next);
    setNotice(`${next.buildings.find((b) => b.id === id).name} ${FEMININE.has(type) ? "criada" : "criado"} no pátio. Arraste para posicionar.`);
    return id;
  };

  // ---------- terreno ----------
  const findSurface = (id) => surfacesOf(factory).find((s) => s.id === id);
  // Retângulo de terreno no ponto `at` (o alvo da câmera). null: limite de peças (ou tipo inválido).
  const addSurface = (kind, at) => {
    const r = addSurfaceTo(factory, kind, at);
    if (!r) return run(null, SITE_NOTICES.full);
    applySite(r.factory);
    setNotice(`${SURFACE_KINDS[kind].label} ${FEMININE.has(kind) ? "criada" : "criado"} no pátio. Arraste para posicionar.`);
    return r.id;
  };
  // A rua inteira num passo só do histórico.
  const addRoad = (draft) => {
    const r = addRoadTo(factory, draft);
    if (!r) return run(null, surfacesOf(factory).length >= MAX_SURFACES ? SITE_NOTICES.full : "A rua precisa de pelo menos 2 pontos.");
    applySite(r.factory);
    setNotice("Rua criada (Ctrl+Z desfaz).");
    return r.id;
  };
  const moveSurface = (id, delta) => (findSurface(id) ? run(moveSurfaceIn(factory, id, delta), null, id) : null);
  const rotateSurface = (id, deg, free) => {
    const s = findSurface(id);
    if (!s || s.kind === "road") return null;
    const { rotation } = snapPose({ x: s.x, z: s.z, rotation: (s.rotation || 0) + deg }, { free });
    const done = run(moveSurfaceIn(factory, id, { dx: 0, dz: 0, rotation }), null, id);
    if (done) setNotice(`Rotação: ${rotation}°`);
    return done;
  };
  const updateSurface = (id, patch) => (findSurface(id) ? run(updateSurfaceIn(factory, id, patch), SITE_NOTICES.ring, id) : null);
  const removeSurface = (id) => {
    const done = run(removeSurfaceFrom(factory, id), null, id);
    if (done) setNotice(`${id} apagado (Ctrl+Z desfaz).`);
    return done;
  };

  const move = (id, pose) => run(moveBuilding(factory, id, pose), SITE_NOTICES.collision, id);

  const rotate = (id, deg, free) => {
    const b = find(id);
    if (!b) return null;
    const pose = snapPose({ x: b.x, z: b.z, rotation: (b.rotation || 0) + deg }, { free });
    const done = run(moveBuilding(factory, id, pose), SITE_NOTICES.collision, id);
    if (done) setNotice(`Rotação: ${pose.rotation}°`);
    return done;
  };

  const update = (id, patch) => {
    const b = find(id);
    if (!b) return null;
    if (isHangar(b) && (patch.width !== undefined || patch.depth !== undefined)) {
      // pedir menos que o conteúdo precisa: avisa em vez de encolher só até o mínimo em silêncio
      const asked = sanitizeHall({ width: patch.width ?? b.width, depth: patch.depth ?? b.depth });
      const min = minHallFor(layoutOf(b));
      if (asked.width < min.width || asked.depth < min.depth) {
        setNotice(SITE_NOTICES.tooSmall);
        return null;
      }
    }
    return run(updateBuilding(factory, id, patch), SITE_NOTICES.collision, id);
  };

  const remove = (id) => {
    const b = find(id);
    const done = run(removeBuilding(factory, id), SITE_NOTICES.last, id);
    if (done) setNotice(`${b.name || b.id} apagado (Ctrl+Z desfaz).`);
    return done;
  };

  return { add: () => addBuilding("hangar"), addBuilding, move, rotate, update, remove, addSurface, addRoad, moveSurface, rotateSurface, updateSurface, removeSurface };
}
