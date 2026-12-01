import * as THREE from "three";
import { CONTENTS_LAYER } from "./binModel.js";
import { PLACE } from "../../domain/hangar/placement.js";

// Marca no chão do kanban que está sendo arrastado (azul = cabe, vermelho = colide) e guias de
// alinhamento tracejadas. Fora do clique (CONTENTS_LAYER).
const OK = new THREE.Color("#2f55e4"),
  BAD = new THREE.Color("#e5484d");

export function createDragFx(scene) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const footMat = new THREE.MeshBasicMaterial({ color: OK, transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false });
  const foot = new THREE.Mesh(new THREE.PlaneGeometry(PLACE.rackHalfX * 2 + 0.3, PLACE.rackHalfZ * 2 + 0.3), footMat);
  foot.rotation.x = -Math.PI / 2;
  foot.position.y = 0.05;
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(foot.geometry), new THREE.LineBasicMaterial({ color: OK, toneMapped: false }));
  foot.add(edge);
  group.add(foot);
  const guideMat = new THREE.LineDashedMaterial({ color: "#2f55e4", dashSize: 0.4, gapSize: 0.25, toneMapped: false, transparent: true, opacity: 0.9 });
  const guides = [0, 1].map(() => {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]), guideMat);
    line.visible = false;
    group.add(line);
    return line;
  });
  group.traverse((o) => o.layers.set(CONTENTS_LAYER));
  return {
    show(pos, rotationDeg, hit, guideList) {
      group.visible = true;
      foot.position.x = pos.x;
      foot.position.z = pos.z;
      foot.rotation.z = (rotationDeg * Math.PI) / 180; // plano deitado: girar em z = girar no chão
      const color = hit ? BAD : OK;
      footMat.color.copy(color);
      footMat.opacity = hit ? 0.4 : 0.28;
      edge.material.color.copy(color);
      guides.forEach((line, i) => {
        const g = guideList[i];
        line.visible = !!g && !hit;
        if (!line.visible) return;
        const a = g.axis === "x" ? new THREE.Vector3(g.value, 0.07, g.from) : new THREE.Vector3(g.from, 0.07, g.value);
        const b = g.axis === "x" ? new THREE.Vector3(g.value, 0.07, g.to) : new THREE.Vector3(g.to, 0.07, g.value);
        line.geometry.setFromPoints([a, b]);
        line.computeLineDistances();
      });
    },
    hide() {
      group.visible = false;
    },
    dispose() {
      scene.remove(group);
      group.traverse((o) => o.geometry?.dispose());
      footMat.dispose();
      edge.material.dispose();
      guideMat.dispose();
    },
  };
}
