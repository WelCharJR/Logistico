import * as THREE from "three";
import { createSiteLayer } from "../site/createSiteLayer.js";
import { toLocal } from "../../domain/factory/pose.js";

// Pátio em volta do hangar: gramado, cascas dos outros prédios e selos, montados num grupo com a
// pose inversa do hangar ativo. Assim o interior continua na origem (o código do hangar não muda)
// e o resto da fábrica aparece onde está no pátio. Fica fora dos raios do hangar (estantes, áreas,
// chão): só o duplo clique pergunta, por pick(), qual outro prédio está sob o mouse.
export function placeSiteRoot(root, building) {
  const origin = toLocal(building, { x: 0, z: 0 });
  root.position.set(origin.x, 0, origin.z);
  root.rotation.y = -THREE.MathUtils.degToRad(building.rotation || 0);
  root.updateMatrixWorld(true);
}

const shown = (o) => {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
};

export function createSiteBackdrop(scene, factory, activeId) {
  const root = new THREE.Group();
  root.name = "site-backdrop";
  scene.add(root);
  const layer = createSiteLayer(root, factory);
  layer.setHidden(activeId, true);
  const place = (f) => {
    const active = f.buildings.find((b) => b.id === activeId);
    if (active) placeSiteRoot(root, active);
  };
  place(factory);
  return {
    root,
    layer,
    // Fábrica nova (o tamanho ou a pose do ativo podem ter mudado): reposiciona sem recriar o palco.
    sync(next) {
      layer.sync(next);
      place(next);
    },
    // Id do outro prédio sob o raio (o ativo está escondido e não conta). occluders: o que fica na
    // frente e tapa o clique (as paredes do hangar ativo).
    pick(raycaster, occluders = []) {
      const shells = layer.shells().filter((g) => g.visible);
      const hits = raycaster.intersectObjects([...shells, ...occluders], true);
      let o = hits.find((h) => shown(h.object))?.object; // o raio do three não olha `visible`
      while (o && o.userData.buildingId === undefined && o.parent) o = o.parent;
      return o?.userData.buildingId ?? null;
    },
    update: (camera, viewportHeight) => layer.update(camera, viewportHeight),
    dispose() {
      layer.dispose();
      scene.remove(root);
    },
  };
}
