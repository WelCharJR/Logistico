import { C, SLAB, box, facadeBand, prism } from "./shellParts.js";

// Cascas dos tipos de prédio da planta (pintura, fábrica de móveis, subestação, monumento,
// cobertura, torre), com a mesma assinatura dos tipos de buildOtherShell.js: (parts, { hx, hz, top, band }).
// `band` (hasFacadeBand): paredes claras e faixa azul logo abaixo do beiral.
// O corpo vai de −hx a hx e de −hz a hz (a laje sai 1 m em volta) e a fachada fica em −z.

// Arco de −hx a hx, subindo de y0 nas pontas a y1 no meio (perfil de telhado em abóbada).
const arch = (hx, y0, y1, n = 16) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [-hx + 2 * hx * t, y0 + (y1 - y0) * Math.sin(Math.PI * t)];
  });

// Posições ao longo de −a..a, nas pontas e a cada no máximo `step`.
const spaced = (a, step) => {
  const n = Math.max(1, Math.ceil((2 * a) / step));
  return Array.from({ length: n + 1 }, (_, i) => -a + (2 * a * i) / n);
};

export const PLANT_SHELLS = {
  // Pintura: galpão alto claro, telhado de duas águas verde-petróleo e chaminés de exaustão das
  // cabines, com portões altos na frente.
  pintura(p, { hx, hz, top, band }) {
    const wall = top * 0.62;
    const ridge = top * 0.82;
    box(p, band ? C.white : "#e3e8ee", -hx, hx, SLAB, wall, -hz, hz);
    if (band) facadeBand(p, hx, hz, wall);
    else box(p, "#2f8f8a", -hx, hx, wall - 1.2, wall - 0.5, -hz - 0.05, hz + 0.05);
    prism(p, "#2f8f8a", [[-hx, wall], [hx, wall], [0, ridge]], -hz, hz);
    const doors = Math.max(1, Math.min(3, Math.floor((2 * hx) / 16)));
    const span = (2 * hx) / doors;
    for (let i = 0; i < doors; i++) {
      const x = -hx + (i + 0.5) * span;
      box(p, "#9fb0c0", x - span * 0.3, x + span * 0.3, SLAB, wall * 0.8, -hz - 0.12, -hz);
    }
    // chaminés nas duas águas, saindo do telhado até o topo
    const s = Math.min(0.8, hx * 0.05);
    for (const x of [-hx * 0.35, hx * 0.35])
      for (const z of spaced(hz * 0.6, hz * 0.6)) box(p, "#c4c9d0", x - s, x + s, wall, top, z - s, z + s);
  },

  // Fábrica de móveis: galpão baixo cor de madeira, rodapé escuro, telhado em abóbada e docas na frente.
  fabrica_moveis(p, { hx, hz, top, band }) {
    const wall = top * 0.6;
    box(p, band ? "#f1e6d6" : "#c9a27a", -hx, hx, SLAB, wall, -hz, hz);
    if (band) facadeBand(p, hx, hz, wall);
    box(p, "#7a5236", -hx - 0.05, hx + 0.05, SLAB, Math.min(1.2, wall * 0.3), -hz - 0.05, hz + 0.05);
    prism(p, band ? "#d5dbe3" : "#6d7f8c", arch(hx, wall, top), -hz, hz);
    const docks = Math.max(1, Math.min(4, Math.floor((2 * hx) / 12)));
    const span = (2 * hx) / docks;
    for (let i = 0; i < docks; i++) {
      const x = -hx + (i + 0.5) * span;
      box(p, "#4a3426", x - Math.min(2, span * 0.3), x + Math.min(2, span * 0.3), SLAB, Math.min(4, wall * 0.75), -hz - 0.12, -hz);
    }
  },

  // Subestação: pátio de brita cercado por mureta, transformadores, pórtico de aço (até o topo) e
  // casinha de comando num canto.
  subestacao(p, { hx, hz, top }) {
    box(p, "#a79f92", -hx, hx, SLAB, SLAB + 0.08, -hz, hz);
    const wall = Math.min(1.4, top * 0.3);
    const t = 0.3;
    box(p, "#c8c2b6", -hx, hx, SLAB, wall, hz - t, hz);
    box(p, "#c8c2b6", -hx, -hx + t, SLAB, wall, -hz, hz);
    box(p, "#c8c2b6", hx - t, hx, SLAB, wall, -hz, hz);
    const gate = Math.min(4, hx * 0.4);
    box(p, "#c8c2b6", -hx, -gate, SLAB, wall, -hz, -hz + t);
    box(p, "#c8c2b6", gate, hx, SLAB, wall, -hz, -hz + t);
    box(p, "#59606b", -gate, gate, SLAB, wall * 0.9, -hz + 0.05, -hz + 0.2);
    // casinha de comando no canto de trás à esquerda
    const hw = Math.min(8, hx * 0.5);
    const hd = Math.min(5, hz * 0.6);
    const hh = Math.min(3.2, top * 0.6);
    box(p, "#e8dcc4", -hx + 0.8, -hx + 0.8 + hw, SLAB, hh, hz - 0.8 - hd, hz - 0.8);
    box(p, "#9a4a33", -hx + 0.6, -hx + 1 + hw, hh, hh + 0.3, hz - 1 - hd, hz - 0.6);
    // transformadores (corpo, aletas e isoladores) na metade da direita
    const tx = -hx + 0.8 + hw + 2;
    const room = hx - 1 - tx;
    const n = Math.max(1, Math.min(3, Math.floor(room / 5)));
    const th = Math.min(2.6, top * 0.45);
    for (let i = 0; i < n; i++) {
      const x = tx + (i + 0.5) * (room / n);
      box(p, "#5c6b60", x - 1.2, x + 1.2, SLAB, th, -0.9, 1.3);
      box(p, "#4b584e", x - 1.5, x + 1.5, SLAB + 0.3, th - 0.3, -0.5, 0.9);
      for (const dx of [-0.6, 0, 0.6]) box(p, "#cdd3d8", x + dx - 0.12, x + dx + 0.12, th, th + 0.8, 0, 0.24);
    }
    // pórtico de aço atravessando o pátio, na frente dos transformadores
    const z = -hz * 0.45;
    const px = hx - 1.5;
    for (const x of [-px, px]) box(p, "#9aa0a6", x - 0.2, x + 0.2, SLAB, top, z - 0.2, z + 0.2);
    box(p, "#9aa0a6", -px, px, top - 0.4, top, z - 0.15, z + 0.15);
  },

  // Monumento: base baixa de dois degraus de pedra e uma lâmina de aço inclinada em cima (forma
  // abstrata, sem desenhar avião).
  monumento(p, { hx, hz, top }) {
    const b1 = SLAB + top * 0.1;
    const b2 = top * 0.22;
    box(p, "#9a6e5f", -hx, hx, SLAB, b1, -hz, hz);
    box(p, "#b78f7b", -hx * 0.6, hx * 0.6, b1, b2, -hz * 0.6, hz * 0.6);
    const w = Math.min(0.5, hz * 0.15);
    prism(p, "#c9ccd1", [[-hx * 0.45, b2], [0, b2], [hx * 0.55, top], [hx * 0.3, top]], -w, w);
    box(p, "#b08d57", -hx * 0.3, hx * 0.3, b1 + (b2 - b1) * 0.25, b1 + (b2 - b1) * 0.75, -hz * 0.6 - 0.06, -hz * 0.6); // placa
  },

  // Torre de controle: base de concreto, fuste fino escuro, piso técnico branco, cabine de vidro
  // um pouco mais larga, laje de cobertura com beiral e mastro de antena até o topo.
  torre(p, { hx, hz, top }) {
    const cab = top - 4.6; // pé da cabine de vidro
    const r = Math.min(hx, hz);
    box(p, "#c9ced6", -r * 0.8, r * 0.8, SLAB, Math.min(3, cab - 4), -r * 0.8, r * 0.8);
    box(p, "#5d636b", -r * 0.42, r * 0.42, SLAB, cab - 1.6, -r * 0.42, r * 0.42);
    box(p, C.white, -r * 0.8, r * 0.8, cab - 1.6, cab, -r * 0.8, r * 0.8);
    box(p, "#2e3d52", -r * 0.85, r * 0.85, cab, top - 1.6, -r * 0.85, r * 0.85);
    box(p, C.white, -r, r, top - 1.6, top - 1, -r, r);
    box(p, "#9aa0a6", -0.08, 0.08, top - 1, top, -0.08, 0.08);
  },

  // Cobertura: só o telhado (laje de 0,4 m) sobre pilares de 0,4 m nas duas bordas longas, nas
  // pontas e a cada no máximo 12 m. Sem paredes: dá para ver o vão por baixo.
  cobertura(p, { hx, hz, top }) {
    box(p, "#7e93a8", -hx, hx, top - 0.4, top, -hz, hz);
    box(p, C.white, -hx - 0.05, hx + 0.05, top - 0.4, top - 0.1, -hz - 0.05, -hz); // testeira
    const z = hz - 0.3;
    for (const x of spaced(hx - 0.3, 12))
      for (const s of [-1, 1]) box(p, "#5b6470", x - 0.2, x + 0.2, SLAB, top - 0.4, s * z - 0.2, s * z + 0.2);
  },
};
