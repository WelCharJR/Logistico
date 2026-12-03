import * as THREE from "three";
import { COLORS, addBox, mat, textTexture } from "../core/theme.js";
import { HALL_DEFAULT, hallBounds, wallCutaway } from "../../domain/hangar/hallSize.js";

// Galpão centrado na origem; o tamanho vem do layout (padrão 60 x 44 m).
// Quatro paredes altas: portões de hangar nas pontas (esquerda e direita, o galpão é comprido em x),
// duas docas de caminhão no fundo e porta de pessoal na frente. Como numa maquete, a parede entre a câmera e o interior some (fica só o
// rodapé), então nenhuma parede esconde o hangar.
// O piso e as marcações ficam sempre visíveis; paredes, portas e pilares vão para structureLayer.
// Altura das paredes: a do hangar (bounds.height; 8,5 m sem o campo); o portão cresce junto (hallBounds).
const THICK = 0.4;

// shell: só a estrutura (paredes, portões, docas), sem terreno, piso, marcações nem corte de parede.
// ground: false quando o pátio (gramado) já faz o papel do terreno em volta.
export function buildHall(scene, structureLayer, bounds = hallBounds(HALL_DEFAULT), { shell = false, ground: withGround = true } = {}) {
  const { minX, maxX, minZ, maxZ, width, depth, docks: DOCKS, hangarDoor } = bounds;
  const gates = bounds.gates ?? { start: true, end: true };
  const doorHalf = hangarDoor.width / 2;
  const wallHeight = bounds.height ?? HALL_DEFAULT.height;

  // ---- terreno, laje e marcações (sempre visíveis) ----
  if (!shell) buildFloor();
  function buildFloor() {
    if (withGround) {
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(width + 220, depth + 220),
        new THREE.MeshStandardMaterial({ color: COLORS.ground, roughness: 1 }),
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.22;
      ground.receiveShadow = true;
      scene.add(ground);
    }

    const slab = addBox(scene, width + 1.2, 0.22, depth + 1.2, 0, -0.11, 0, mat(COLORS.floorEdge, { roughness: 0.9 }), { radius: 0.08, cast: false });
    slab.receiveShadow = true;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshStandardMaterial({ color: COLORS.floor, roughness: 0.85 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.002;
    floor.receiveShadow = true;
    scene.add(floor);

    const markings = new THREE.Group();
    scene.add(markings);
    const paint = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false });
    const yellowPaint = paint(COLORS.yellow);
    const stripe = (x, z, w, d, material = yellowPaint) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.012, z);
      markings.add(m);
      return m;
    };
    // Faixa de segurança tracejada em frente às docas
    if (DOCKS.length) for (let x = minX + 1; x < maxX - 1; x += 1.6) stripe(x + 0.4, minZ + 6.4, 0.8, 0.12);
    // Portões do hangar (pontas): trilho escuro no piso e faixa amarela de área de manobra
    const railPaint = paint("#9aa3b2");
    [[minX, 1, gates.start], [maxX, -1, gates.end]].forEach(([x, inward, open]) => {
      if (!open) return;
      stripe(x + inward * 0.35, 0, 0.16, hangarDoor.width, railPaint);
      stripe(x + inward * 1.6, 0, 0.14, hangarDoor.width + 1.2);
      stripe(x + inward * 0.9, -doorHalf - 0.6, 1.4, 0.14);
      stripe(x + inward * 0.9, doorHalf + 0.6, 1.4, 0.14);
    });
    // Vagas demarcadas diante de cada doca
    DOCKS.forEach((x) => {
      stripe(x - 1.9, minZ + 3.2, 0.1, 5.2);
      stripe(x + 1.9, minZ + 3.2, 0.1, 5.2);
      stripe(x, minZ + 5.8, 3.9, 0.1);
    });
    // Faixa de pedestres saindo da porta de pessoal (centro da frente)
    const white = paint("#ffffff");
    for (let i = 0; i < 7; i++) stripe(0, maxZ - 1 - i * 0.7, 2.6, 0.34, white);
    // Zona de recarga das empilhadeiras (canto da frente à esquerda, fora do portão)
    const zoneZ = maxZ - 2.8;
    const zone = stripe(minX + 4.2, zoneZ, 5, 3.6, paint("#bfe7cf"));
    zone.material.opacity = 0.75;
    [[minX + 1.7, zoneZ, 0.08, 3.6], [minX + 6.7, zoneZ, 0.08, 3.6], [minX + 4.2, zoneZ - 1.8, 5, 0.08], [minX + 4.2, zoneZ + 1.8, 5, 0.08]].forEach(
      ([x, z, w, d]) => stripe(x, z, w, d, paint(COLORS.green)),
    );
  }

  // ---- estrutura (pode ser ocultada) ----
  const wallMat = mat(COLORS.wall, { roughness: 0.7 });
  const ribMat = mat(COLORS.wallRib, { roughness: 0.6 });
  const blueMat = mat(COLORS.blue, { roughness: 0.45, metalness: 0.15 });
  const steelMat = mat(COLORS.steel, { roughness: 0.4, metalness: 0.35 });
  const glassMat = mat(COLORS.glass, { roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.75 });
  const H = wallHeight;

  // Cada lado num grupo próprio, para poder sumir com a parede que fica de frente para a câmera.
  const sides = {};
  ["back", "front", "left", "right"].forEach((name) => {
    sides[name] = new THREE.Group();
    sides[name].name = "wall-" + name;
    structureLayer.add(sides[name]);
  });

  // Parede ao longo de x (fundo/frente) ou de z (laterais), com vãos { c, w, h } e verga sobre cada vão.
  const wallRun = (group, alongX, at, from, to, openings, height, material, thick, lintel = true) => {
    const box = (c0, c1, y0, y1) => {
      const len = c1 - c0;
      if (len <= 0.01 || y1 - y0 <= 0.01) return;
      const mid = (c0 + c1) / 2,
        h = y1 - y0;
      if (alongX) addBox(group, len, h, thick, mid, y0 + h / 2, at, material, { radius: 0.05 });
      else addBox(group, thick, h, len, at, y0 + h / 2, mid, material, { radius: 0.05 });
    };
    let cursor = from;
    [...openings].sort((a, b) => a.c - b.c).forEach((o) => {
      box(cursor, o.c - o.w / 2, 0, height);
      if (lintel) box(o.c - o.w / 2, o.c + o.w / 2, o.h, height);
      cursor = o.c + o.w / 2;
    });
    box(cursor, to, 0, height);
  };
  const clearOf = (openings, c, margin) => openings.every((o) => Math.abs(o.c - c) > o.w / 2 + margin);

  const hangarOpening = { c: 0, w: hangarDoor.width + 1.2, h: hangarDoor.height + 0.6 };
  const dockOpenings = DOCKS.map((x) => ({ c: x, w: 4.1, h: 4.55 }));
  const personOpening = { c: 0, w: 1.6, h: 2.6 };
  const signSpace = { c: 0, w: 10.4, h: 0 }; // nervuras e pilares não cobrem o letreiro
  const openingsOf = { back: dockOpenings, front: [personOpening], left: gates.start ? [hangarOpening] : [], right: gates.end ? [hangarOpening] : [] };

  // as quatro paredes, faixa azul no topo, nervuras e pilares por dentro
  [["back", minZ, 1], ["front", maxZ, -1]].forEach(([name, z, inward]) => {
    const g = sides[name];
    const openings = openingsOf[name];
    wallRun(g, true, z - inward * 0.2, minX - THICK, maxX + THICK, openings, H, wallMat, THICK);
    const keepClear = name === "back" ? [...openings, signSpace] : openings;
    addBox(g, width + 0.5, 0.45, 0.5, 0, H + 0.05, z - inward * 0.2, blueMat, { radius: 0.08 });
    for (let x = minX + 1; x < maxX; x += 2) {
      if (!clearOf(keepClear, x, 0.8)) continue;
      addBox(g, 0.12, H - 0.8, 0.08, x, H / 2 - 0.2, z + inward * 0.04, ribMat, { radius: 0.02, cast: false });
    }
    let last = -Infinity;
    for (let x = minX + 4; x <= maxX - 4; x += 2) {
      if (!clearOf(keepClear, x, 1.2) || x - last < 7) continue;
      last = x;
      addBox(g, 0.45, H, 0.45, x, H / 2, z + inward * 0.25, steelMat, { radius: 0.06 });
    }
  });
  personDoor(sides.front, maxZ, -1);
  [["left", minX, 1], ["right", maxX, -1]].forEach(([name, x, inward]) => {
    const g = sides[name];
    const openings = openingsOf[name];
    wallRun(g, false, x - inward * 0.2, minZ, maxZ, openings, H, wallMat, THICK);
    addBox(g, 0.5, 0.45, depth + 0.5, x - inward * 0.2, H + 0.05, 0, blueMat, { radius: 0.08 });
    // fita de janelas acima do portão e nas sobras de parede
    for (let z = minZ + 4; z < maxZ - 2; z += 6) addBox(g, 0.1, 1.1, 4.4, x + inward * 0.02, H - 0.75, z, glassMat, { radius: 0.04, cast: false });
    let lastZ = -Infinity;
    for (let z = minZ + 4; z <= maxZ - 4; z += 2) {
      if (!clearOf(openings, z, 0.4) || z - lastZ < 7) continue;
      lastZ = z;
      addBox(g, 0.45, H, 0.45, x + inward * 0.25, H / 2, z, steelMat, { radius: 0.06 });
    }
    // portão: construído como se fosse numa parede ao longo de x e girado para a ponta
    if (!openings.length) return;
    const gateGroup = new THREE.Group();
    gateGroup.position.set(x, 0, 0);
    gateGroup.rotation.y = (inward * Math.PI) / 2;
    g.add(gateGroup);
    hangarGate(gateGroup, 0, 1);
  });

  // Rodapé sempre visível (por dentro da parede): mantém o contorno quando a parede some.
  const plinth = new THREE.Group();
  structureLayer.add(plinth);
  [["back", minZ, 1], ["front", maxZ, -1]].forEach(([name, z, inward]) =>
    wallRun(plinth, true, z - inward * 0.2, minX - 0.36, maxX + 0.36, openingsOf[name], 0.7, wallMat, 0.34, false),
  );
  [["left", minX, 1], ["right", maxX, -1]].forEach(([name, x, inward]) => wallRun(plinth, false, x - inward * 0.2, minZ, maxZ, openingsOf[name], 0.7, wallMat, 0.34, false));

  // Porta de pessoal: moldura azul, folha cinza e placa verde de saída
  function personDoor(g, z, inward) {
    const face = z - inward * 0.2;
    [-1, 1].forEach((s) => addBox(g, 0.2, 2.6, 0.5, s * 0.7, 1.3, face, blueMat, { radius: 0.04 }));
    addBox(g, 1.6, 0.2, 0.5, 0, 2.6, face, blueMat, { radius: 0.04 });
    addBox(g, 1.2, 2.45, 0.08, 0, 1.23, face + inward * 0.12, mat("#dfe4ec", { roughness: 0.5 }), { radius: 0.02 });
    addBox(g, 0.5, 0.22, 0.06, 0, 3.0, face + inward * 0.22, mat(COLORS.green, { roughness: 0.5 }), { radius: 0.03, cast: false });
  }

  // Portão de hangar: viga azul com trilho, colunas e folhas deslizantes escalonadas com fita de janelas.
  function hangarGate(g, z, inward) {
    const w = hangarDoor.width,
      h = hangarDoor.height;
    const leafMat = mat("#e9edf3", { roughness: 0.55, metalness: 0.1 });
    const seamMat = mat("#d3dae5", { roughness: 0.5 });
    const kickMat = mat("#8f99a8", { roughness: 0.6, metalness: 0.3 });
    const face = z - inward * 0.2;
    addBox(g, w + 1.8, 0.6, 0.7, 0, h + 0.3, face, blueMat, { radius: 0.06 });
    [-1, 1].forEach((s) => addBox(g, 0.6, h, 0.7, s * (w / 2 + 0.3), h / 2, face, blueMat, { radius: 0.06 }));
    const n = Math.max(4, Math.round(w / 4.6));
    const leafW = w / n;
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + leafW * (i + 0.5);
      const lz = face + inward * (i % 2 ? 0.16 : 0.02);
      addBox(g, leafW - 0.05, h - 0.06, 0.12, cx, h / 2, lz, leafMat, { radius: 0.02 });
      [0.24, 0.42, 0.6].forEach((t) => addBox(g, leafW - 0.3, 0.05, 0.03, cx, h * t, lz + inward * 0.07, seamMat, { radius: 0.01, cast: false }));
      addBox(g, leafW - 0.5, 0.75, 0.04, cx, h * 0.8, lz + inward * 0.07, glassMat, { radius: 0.03, cast: false });
      addBox(g, leafW - 0.05, 0.32, 0.14, cx, 0.16, lz, kickMat, { radius: 0.02, cast: false });
    }
  }

  // Portas de doca (fundo): moldura azul, porta de enrolar e nivelador escuro no piso
  const back = sides.back;
  const shutterMat = mat("#eef1f6", { roughness: 0.5 });
  const grooveMat = mat("#d7dde7", { roughness: 0.5 });
  const rubberMat = mat(COLORS.rubber, { roughness: 0.8 });
  DOCKS.forEach((x, i) => {
    const doorW = 3.4,
      doorH = 4.2,
      z = minZ + 0.02;
    addBox(back, 0.35, doorH + 0.35, 0.35, x - doorW / 2 - 0.17, (doorH + 0.35) / 2, z + 0.12, blueMat, { radius: 0.06 });
    addBox(back, 0.35, doorH + 0.35, 0.35, x + doorW / 2 + 0.17, (doorH + 0.35) / 2, z + 0.12, blueMat, { radius: 0.06 });
    addBox(back, doorW + 0.7, 0.4, 0.4, x, doorH + 0.35, z + 0.12, blueMat, { radius: 0.06 });
    addBox(back, doorW, doorH, 0.08, x, doorH / 2, z + 0.02, shutterMat, { radius: 0.02, cast: false });
    for (let y = 0.4; y < doorH; y += 0.38) addBox(back, doorW - 0.04, 0.04, 0.03, x, y, z + 0.08, grooveMat, { radius: 0.01, cast: false });
    addBox(back, doorW - 0.2, 0.05, 1.8, x, 0.03, minZ + 0.9, mat("#9aa3b2", { roughness: 0.6, metalness: 0.4 }), { radius: 0.02, cast: false });
    [-1, 1].forEach((s) => addBox(back, 0.35, 0.5, 0.25, x + s * 1.55, 0.6, minZ + 0.15, rubberMat, { radius: 0.05 }));
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.5),
      new THREE.MeshBasicMaterial({ toneMapped: false, map: textTexture("D" + (i + 1), { width: 256, height: 116, font: "800 72px Inter, system-ui, sans-serif" }) }),
    );
    plate.position.set(x, doorH + 0.95, minZ + 0.03);
    back.add(plate);
  });

  // Letreiro no centro da parede do fundo
  const signY = 5.4;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 1.6),
    new THREE.MeshBasicMaterial({ toneMapped: false, map: textTexture("HANGAR DIGITAL", { width: 1024, height: 182, bg: "#ffffff", fg: COLORS.blue, font: "800 104px Inter, system-ui, sans-serif", radius: 26 }) }),
  );
  sign.position.set(0, signY, minZ + 0.03);
  back.add(sign);
  addBox(back, 0.5, 0.5, 0.06, -5.2, signY, minZ + 0.04, blueMat, { radius: 0.08, cast: false });

  return shell ? { update() {} } : createCutaway(sides, glassMat);
}

// Esmaece e esconde a parede que está entre a câmera e o interior (materiais próprios por lado;
// o vidro é o material compartilhado que acende à noite, então ele só aparece/some).
function createCutaway(sides, glassMat) {
  const states = Object.entries(sides).map(([name, group]) => {
    const clones = new Map();
    const toggles = [];
    group.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material === glassMat) return toggles.push(o);
      if (!o.material.userData.shared) {
        o.material.userData.base = o.material.opacity;
        clones.set(o.material, o.material);
        return;
      }
      let c = clones.get(o.material);
      if (!c) {
        c = o.material.clone();
        c.userData = { base: o.material.transparent ? o.material.opacity : 1 };
        clones.set(o.material, c);
      }
      o.material = c;
    });
    const mats = [...new Set(clones.values())];
    mats.forEach((m) => (m.userData.baseTransparent = m.transparent));
    return { name, group, mats, toggles, fade: null };
  });
  const apply = (s, f) => {
    s.group.visible = f > 0.01;
    s.toggles.forEach((o) => (o.visible = f > 0.5));
    s.mats.forEach((m) => {
      const transparent = f < 1 || m.userData.baseTransparent;
      if (m.transparent !== transparent) {
        m.transparent = transparent;
        m.needsUpdate = true;
      }
      m.opacity = m.userData.base * f;
      m.depthWrite = f > 0.6;
    });
  };
  const dir = new THREE.Vector3();
  return {
    update(camera, damping = 1) {
      camera.getWorldDirection(dir);
      states.forEach((s) => {
        const goal = wallCutaway(s.name, dir.x, dir.z);
        if (s.fade === goal) return;
        let next = s.fade === null ? goal : s.fade + (goal - s.fade) * Math.min(1, damping * 2.2);
        if (Math.abs(next - goal) < 0.01) next = goal;
        s.fade = next;
        apply(s, next);
      });
    },
  };
}
