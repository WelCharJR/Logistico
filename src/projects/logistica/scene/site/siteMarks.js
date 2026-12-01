import * as THREE from "three";
import { COLORS } from "../core/theme.js";
import { SITE } from "../../domain/factory/site.js";

// Marcas no chão do pátio: contorno azul do hangar selecionado e o fantasma do arrasto
// (volume translúcido mais a área de folga no chão; verde = cabe, vermelho = colide).
const OK = new THREE.Color(COLORS.green);
const BAD = new THREE.Color("#e5484d");
const RING = { gap: 2, width: 0.9 }; // a laje da casca passa 1,2 m da parede
const GHOST_HEIGHT = 10.2;

const rect = (w, d) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -d / 2);
  s.lineTo(w / 2, -d / 2);
  s.lineTo(w / 2, d / 2);
  s.lineTo(-w / 2, d / 2);
  s.closePath();
  return s;
};

const pose = (obj, { x, z, rotation }) => {
  obj.position.x = x;
  obj.position.z = z;
  obj.rotation.y = ((rotation ?? 0) * Math.PI) / 180;
};

export function createSiteMarks(parent) {
  const group = new THREE.Group();
  group.name = "site-marks";
  parent.add(group);

  // Seleção: moldura (retângulo com furo) em volta da laje.
  const ringMat = new THREE.MeshBasicMaterial({ color: COLORS.blue, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.BufferGeometry(), ringMat);
  ring.position.y = 0.04;
  ring.renderOrder = 2;
  ring.visible = false;
  group.add(ring);
  let ringKey = null;

  // Fantasma: volume do hangar e a área de folga (SITE.clearance / 2 em volta) no chão.
  const ghost = new THREE.Group();
  ghost.visible = false;
  group.add(ghost);
  const volumeMat = new THREE.MeshBasicMaterial({ color: OK, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false });
  const volume = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), volumeMat);
  const edgeMat = new THREE.LineBasicMaterial({ color: OK, toneMapped: false });
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(volume.geometry), edgeMat);
  volume.add(edges);
  const zoneMat = new THREE.MeshBasicMaterial({ color: OK, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false });
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), zoneMat);
  zone.position.y = 0.05;
  const zoneEdges = new THREE.LineSegments(new THREE.EdgesGeometry(zone.geometry), edgeMat);
  zone.add(zoneEdges);
  ghost.add(volume, zone);
  [ring, volume, edges, zone, zoneEdges].forEach((o) => (o.raycast = () => {})); // marcas não pegam clique

  return {
    // { width, depth, x, z, rotation } do hangar selecionado, ou null.
    select(target) {
      ring.visible = !!target;
      if (!target) return;
      const key = target.width + "x" + target.depth;
      if (key !== ringKey) {
        ringKey = key;
        const inner = { w: target.width + 2 * RING.gap, d: target.depth + 2 * RING.gap };
        const outer = rect(inner.w + 2 * RING.width, inner.d + 2 * RING.width);
        outer.holes.push(rect(inner.w, inner.d));
        ring.geometry.dispose();
        ring.geometry = new THREE.ShapeGeometry(outer).rotateX(-Math.PI / 2);
      }
      pose(ring, target);
    },
    ghost(target, valid = true) {
      ghost.visible = !!target;
      if (!target) return;
      const color = valid ? OK : BAD;
      volumeMat.color.copy(color);
      edgeMat.color.copy(color);
      zoneMat.color.copy(color);
      volumeMat.opacity = valid ? 0.14 : 0.24;
      volume.scale.set(target.width + 0.6, GHOST_HEIGHT, target.depth + 0.6);
      zone.scale.set(target.width + SITE.clearance, 1, target.depth + SITE.clearance);
      pose(ghost, target);
    },
    ghostVisible: () => ghost.visible,
    dispose() {
      parent.remove(group);
      [ring, volume, edges, zone, zoneEdges].forEach((o) => o.geometry.dispose());
      [ringMat, volumeMat, edgeMat, zoneMat].forEach((m) => m.dispose());
    },
  };
}
