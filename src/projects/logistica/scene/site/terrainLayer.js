import * as THREE from "three";
import { buildTerrainGeometry } from "./terrainGeometry.js";

// Terreno do pátio numa malha só. Não grava profundidade e é desenhado logo depois do gramado
// (renderOrder −1; o gramado é −2): por baixo de tudo, sem piscar contra a grama, e as lajes e o
// piso dos hangares, desenhados depois, cobrem o terreno que passa por baixo deles.
// Recebe sombra, não projeta e não pega raio (o clique nas peças é por conta das regras do pátio).
export function createTerrainLayer(parent) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mesh.name = "site-terrain";
  mesh.renderOrder = -1;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.raycast = () => {};
  mesh.frustumCulled = false; // a caixa muda a cada redesenho; o terreno quase sempre está à vista
  mesh.visible = false;
  parent.add(mesh);
  let last = { surfaces: undefined, selectedId: undefined };

  return {
    mesh,
    // Só refaz a geometria quando a lista de peças (outra referência) ou a seleção muda; duas
    // listas vazias contam como a mesma (fábrica sem terreno: surfacesOf devolve um [] novo).
    sync(surfaces, selectedId = null) {
      const same = surfaces === last.surfaces || (surfaces.length === 0 && last.surfaces?.length === 0);
      if (same && selectedId === last.selectedId) return;
      last = { surfaces, selectedId };
      mesh.geometry.dispose();
      mesh.geometry = buildTerrainGeometry(surfaces, { selectedId });
      mesh.visible = mesh.geometry.attributes.position.count > 0;
    },
    dispose() {
      parent.remove(mesh);
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
