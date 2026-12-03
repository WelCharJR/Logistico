// Planta da unidade da Embraer em Gavião Peixoto: terreno, medidos à mão em imagens de satélite
// (as imagens ficam fora do repositório; aqui só os números). Convenção: x para leste, z para sul (norte = −z),
// metros, giro em graus como em site.js. Origem no centro do salão principal do G-1350 (10).
// Escalas: pista inteira 4967 m = 802,6 px (6,19 m/px); visão geral 1,84 m/px (registrada na pista inteira,
// conferida pela largura da pista de 45 m); aproximações 0,46 m/px (4× a visão geral; KC-390 de 35,2 m no
// pátio 16); imagem da pista de terra 3,10 m/px. Erro aceitável ~10 m.
// Formato de sanitizeSurface, sem ids (gaviaoPeixoto.js numera pela posição).
export const GPX_SURFACES = [
  // Pista principal 02R/20L (pista-completa)
  { kind: "runway", x: -443, z: 1705, width: 4967, depth: 45, rotation: 271 },
  // Área de giro (pista-de-terra)
  { kind: "pavement", x: -404, z: 2124, width: 113, depth: 180, rotation: 0 },
  // Pista de terra 02L/20R (pista-de-terra)
  { kind: "dirt_runway", x: -1195, z: 1091, width: 1800, depth: 56, rotation: 270 },
  // Ligação de terra (diagonal) (pista-de-terra)
  { kind: "dirt_runway", x: -1085, z: 2009, width: 285, depth: 12, rotation: 316 },
  // Ligação de terra (pista-de-terra)
  { kind: "dirt_runway", x: -722, z: 2111, width: 520, depth: 12, rotation: 359 },
  // Pátio de terra (pista-de-terra)
  { kind: "dirt_runway", x: 200, z: 801, width: 681, depth: 56, rotation: 0 },
  // Caminho de terra (sudeste) (pista-de-terra)
  { kind: "dirt_runway", x: 50, z: 1153, width: 1072, depth: 10, rotation: 322 },
  // Caminho de terra (laço) (pista-de-terra)
  { kind: "dirt_runway", x: 238, z: 975, width: 271, depth: 10, rotation: 305 },
  // Caminho de terra (laço sul) (pista-de-terra)
  { kind: "dirt_runway", x: 309, z: 1089, width: 279, depth: 10, rotation: 0 },
  // Taxiway paralela (norte) (visao-geral)
  { kind: "taxiway", x: -267, z: -440, width: 607, depth: 23, rotation: 270 },
  // Taxiway paralela (sul) (visao-geral)
  { kind: "taxiway", x: -267, z: 165, width: 604, depth: 23, rotation: 270 },
  // Taxiway dos hangares (norte) (visao-geral)
  { kind: "taxiway", x: -118, z: -93, width: 559, depth: 21, rotation: 270 },
  // Taxiway dos hangares (sul) (visao-geral)
  { kind: "taxiway", x: -118, z: 467, width: 559, depth: 21, rotation: 270 },
  // Ligação norte (visao-geral)
  { kind: "taxiway", x: -293, z: 75, width: 351, depth: 23, rotation: 0 },
  // Ligação do pátio 16 (visao-geral)
  { kind: "taxiway", x: -290, z: 463, width: 345, depth: 23, rotation: 0 },
  // Ligação central (perto-sul)
  { kind: "taxiway", x: -193, z: 259, width: 170, depth: 18, rotation: 0 },
  // Pista de acesso norte (perto-norte)
  { kind: "taxiway", x: -60, z: -362, width: 354, depth: 21, rotation: 0 },
  // Pátio de aeronaves 16 (perto-sul)
  { kind: "pavement", x: -190, z: 472, width: 102, depth: 138, rotation: 0 },
  // Pátio 1 (perto-norte)
  { kind: "pavement", x: -186, z: -319, width: 90, depth: 64, rotation: 0 },
  // Pátio dos hangares norte (perto-norte)
  { kind: "pavement", x: -120, z: -271, width: 41, depth: 161, rotation: 0 },
  // Pátio sul do hangar 2 (perto-norte)
  { kind: "pavement", x: -60, z: -209, width: 78, depth: 37, rotation: 0 },
  // Pátio do G-1350 e G-1340 (perto-centro)
  { kind: "pavement", x: -82, z: 127, width: 57, depth: 140, rotation: 0 },
  // Pátio do G-1160 (perto-sul)
  { kind: "pavement", x: -83, z: 385, width: 49, depth: 193, rotation: 0 },
  // Estacionamento 18 (noroeste) (visao-geral)
  { kind: "parking", x: 168, z: 416, width: 227, depth: 34, rotation: 52 },
  // Estacionamento 18 (centro) (visao-geral)
  { kind: "parking", x: 191, z: 445, width: 300, depth: 34, rotation: 52 },
  // Estacionamento 18 (sudeste) (visao-geral)
  { kind: "parking", x: 213, z: 473, width: 374, depth: 34, rotation: 52 },
  // Plataformas de ônibus (perto-sul)
  { kind: "bus_stop", x: 417, z: 254, width: 222, depth: 12, rotation: 0 },
  // Rua principal (visao-geral)
  { kind: "road", points: [[125, -394], [125, 253], [50, 334], [44, 651], [72, 673], [105, 667]], closed: false, width: 10 },
  // Rua nordeste (visao-geral)
  { kind: "road", points: [[125, -394], [340, -689]], closed: false, width: 10 },
  // Rua norte (visao-geral)
  { kind: "road", points: [[125, -192], [556, -192]], closed: false, width: 8 },
  // Rua do prédio 4 (visao-geral)
  { kind: "road", points: [[267, -466], [271, -361], [276, -192]], closed: false, width: 8 },
  // Rua norte do prédio 4 (visao-geral)
  { kind: "road", points: [[271, -361], [453, -361]], closed: false, width: 8 },
  // Rua leste do prédio 4 (visao-geral)
  { kind: "road", points: [[412, -361], [412, -192]], closed: false, width: 8 },
  // Rua do meio (visao-geral)
  { kind: "road", points: [[285, -192], [293, 191], [427, 191]], closed: false, width: 8 },
  // Rua do refeitório (visao-geral)
  { kind: "road", points: [[125, 77], [412, 77]], closed: false, width: 8 },
  // Avenida das plataformas (perto-sul)
  { kind: "road", points: [[26, 281], [252, 281]], closed: false, width: 10 },
  // Avenida leste (visao-geral)
  { kind: "road", points: [[326, 277], [550, 270]], closed: false, width: 12 },
  // Rotatória da réplica (perto-sul)
  { kind: "road", points: [[318, 281], [309, 303], [287, 312], [265, 303], [256, 281], [265, 259], [287, 250], [309, 259]], closed: true, width: 10 },
  // Rotatória leste (visao-geral)
  { kind: "road", points: [[589, 268], [583, 282], [569, 288], [554, 282], [548, 268], [554, 254], [569, 248], [583, 254]], closed: true, width: 10 },
  // Rua do estacionamento (oeste) (visao-geral)
  { kind: "road", points: [[90, 478], [90, 649]], closed: false, width: 8 },
  // Rua do estacionamento (sudeste) (visao-geral)
  { kind: "road", points: [[101, 654], [445, 281]], closed: false, width: 8 },
  // Rua do estacionamento (noroeste) (visao-geral)
  { kind: "road", points: [[90, 489], [219, 327], [363, 320]], closed: false, width: 8 },
  // Estrada à direita (visao-geral)
  { kind: "road", points: [[579, -899], [579, 84], [572, 896], [569, 1143], [492, 1453], [415, 1762], [362, 2072], [374, 2381], [436, 2690], [523, 3000], [579, 3309], [579, 3495], [523, 3773], [430, 4083]], closed: false, width: 12 },
];
