import { addHangar, moveBuilding, removeBuilding, snapPose, updateBuilding } from "../domain/factory/site.js";
import { layoutOf } from "../domain/factory/factory.js";
import { minHallFor, sanitizeHall } from "../domain/hangar/hallSize.js";

export const SITE_NOTICES = {
  collision: "Não cabe aqui: precisa de 6 m livres em volta.",
  tooSmall: "Não dá para diminuir: há itens perto da borda.",
  last: "A fábrica precisa de pelo menos um hangar.",
};

// Ações do pátio: cada uma usa as regras de domain/factory/site.js e grava pelo applySite (que
// registra o passo no histórico do pátio). Quando a regra recusa (null), mostra o aviso.
// Devolvem o id afetado (ou null quando nada mudou).
export function useSiteActions({ factory, applySite, setNotice }) {
  const find = (id) => factory.buildings.find((b) => b.id === id);
  const run = (next, notice, id) => {
    if (!next) {
      setNotice(notice);
      return null;
    }
    applySite(next);
    return id;
  };

  const add = () => {
    const { factory: next, id } = addHangar(factory);
    applySite(next);
    setNotice(`${next.buildings.find((b) => b.id === id).name} criado no pátio. Arraste para posicionar.`);
    return id;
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
    if (patch.width !== undefined || patch.depth !== undefined) {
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

  return { add, move, rotate, update, remove };
}
