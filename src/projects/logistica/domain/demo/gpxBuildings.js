// Planta da unidade da Embraer em Gavião Peixoto: prédios, medidos à mão em imagens de satélite
// (as imagens ficam fora do repositório; aqui só os números). Convenção: x para leste, z para sul (norte = −z),
// metros, giro em graus como em site.js. Origem no centro do salão principal do G-1350 (10).
// Escalas: pista inteira 4967 m = 802,6 px (6,19 m/px); visão geral 1,84 m/px (registrada na pista inteira,
// conferida pela largura da pista de 45 m); aproximações 0,46 m/px (4× a visão geral; KC-390 de 35,2 m no
// pátio 16); imagem da pista de terra 3,10 m/px. Erro aceitável ~10 m.
// Só o salão retangular maior de cada hangar é hangar; as alas são prédios com o mesmo nome e sufixo e o
// mesmo `group` (encostam sem a folga de 6 m). Sem ids: gaviaoPeixoto.js numera pela posição.
// `examples` ({ names, count }): kanbans de exemplo do hangar (exampleKanbans); sem o campo, o hangar fica vazio.
// Trocar qual hangar tem exemplos é mover esse campo de uma linha para outra.
// Alturas pela proporção das fotos aéreas oblíquas: os hangares de montagem (Montagem final KC-390,
// Estrutura ST/KC-390) e o G-1350 são os mais altos (20 m); G-1340 16 m, G-1160 15 m e o G-1342, pequeno,
// 10 m (`height` do hangar, padrão 8,5). Alas e anexos nunca passam do hangar do grupo (8–9 m), galpões
// industriais 8–12 m, administrativos mais baixos (refeitório e recepção 5–6 m); torre de controle
// (foto-aerea-recepcao, perto-sul) encostada a leste do prédio baixo ao sul do G-1160.
export const GPX_BUILDINGS = [
  { type: "hangar", name: "Montagem final KC-390", x: 11, z: -255, width: 190, depth: 56, height: 20, group: "H2", examples: { names: ["Fixadores fuselagem", "Elétrica", "Trem de pouso", "Ferramentas"], count: 16 } },
  { type: "predio", name: "Montagem final KC-390 (ala norte)", x: 78, z: -305, width: 54, depth: 44, height: 9, group: "H2" },
  { type: "hangar", name: "Estrutura ST/KC-390 e montagem final ST", x: 213, z: -12, width: 122, depth: 116, height: 20, examples: { names: ["Fixadores asa", "Estrutura", "Painéis", "Ferramentas"], count: 16 } },
  { type: "hangar", name: "G-1350 Logística", x: 0, z: 0, width: 116, depth: 110, height: 20, group: "G-1350", examples: { names: ["Fixadores", "Hidráulica", "Elétrica", "Ferramentas"], count: 24 } },
  { type: "predio", name: "G-1350 Logística (ala leste)", x: 85, z: 0, width: 55, depth: 110, height: 9, group: "G-1350" },
  { type: "hangar", name: "G-1340 Aviões comerciais", x: 16, z: 155, width: 138, depth: 78, height: 16, group: "G-1340", examples: { names: ["Fixadores fuselagem", "Acabamento", "Elétrica"], count: 12 } },
  { type: "predio", name: "G-1340 Aviões comerciais (ala leste)", x: 95, z: 152, width: 21, depth: 77, height: 9, group: "G-1340" },
  { type: "hangar", name: "G-1342", x: 94, z: 92, width: 40, depth: 30, height: 10 },
  { type: "hangar", name: "G-1160", x: -21, z: 389, width: 74, depth: 120, height: 15, group: "G-1160" },
  { type: "predio", name: "G-1160 (anexo norte)", x: -1, z: 310, width: 27, depth: 38, height: 8, group: "G-1160" },
  { type: "pintura", name: "Pintura", x: -57, z: -145, width: 54, depth: 99, height: 12, group: "Pintura" },
  { type: "pintura", name: "Pintura (ala leste)", x: -21, z: -164, width: 18, depth: 54, height: 10, group: "Pintura" },
  { type: "predio", name: "Prédio 8", x: 27, z: -157, width: 78, depth: 39, height: 8, group: "Pintura" },
  { type: "predio", name: "Prédio 8 (ala sul)", x: 31, z: -120, width: 122, depth: 34, height: 8, group: "Pintura" },
  { type: "fabrica_moveis", name: "FME (Fábrica de Móveis da Embraer)", x: 162, z: -291, width: 45, depth: 129, height: 10 },
  { type: "fabrica_moveis", name: "FME (galpão leste)", x: 209, z: -278, width: 32, depth: 92, height: 8 },
  { type: "fabrica_moveis", name: "FME (galpão norte)", x: 235, z: -351, width: 52, depth: 26, height: 8 },
  { type: "predio", name: "Prédio 1 (apoio do pátio)", x: -222, z: -344, width: 17, depth: 13, height: 5 },
  { type: "predio", name: "Galpão norte", x: -61, z: -328, width: 54, depth: 52, height: 10 },
  // "Logistics" da foto-aerea-rotulada (vista de nordeste para sudoeste; "Structural Assembling" = Estrutura ST/KC-390)
  { type: "predio", name: "Logística", x: 334, z: -270, width: 64, depth: 137, height: 10 },
  { type: "predio", name: "Prédio 5", x: 321, z: -441, width: 75, depth: 28, height: 8 },
  { type: "predio", name: "Galpão leste", x: 435, z: -316, width: 30, depth: 59, height: 8 },
  { type: "refeitorio", name: "Refeitório", x: 180, z: 144, width: 37, depth: 40, height: 5, rotation: 40, group: "Refeitório" },
  { type: "refeitorio", name: "Refeitório (ala sul)", x: 210, z: 176, width: 46, depth: 48, height: 5, rotation: 40, group: "Refeitório" },
  { type: "escritorio", name: "SAAB–Embraer", x: 392, z: 121, width: 108, depth: 29, height: 7, group: "SAAB" },
  { type: "escritorio", name: "SAAB–Embraer (anexo)", x: 392, z: 122, width: 48, depth: 61, height: 6, group: "SAAB" },
  { type: "bombeiros", name: "COBE (Corpo de Bombeiros)", x: -70, z: 260, width: 24, depth: 24, height: 8 },
  { type: "predio", name: "Galpão ao lado do COBE", x: 28, z: 252, width: 126, depth: 46, height: 9 },
  { type: "auditorio", name: "Auditório", x: 90, z: 329, width: 60, depth: 37, height: 8, rotation: 47 },
  { type: "predio", name: "Prédio ao lado do auditório", x: 151, z: 359, width: 34, depth: 24, height: 6, rotation: 48 },
  { type: "predio", name: "Prédio junto ao estacionamento", x: 105, z: 416, width: 43, depth: 35, height: 6, rotation: 45 },
  { type: "escritorio", name: "G-1190B Recepção", x: 197, z: 281, width: 22, depth: 38, height: 6 },
  { type: "predio", name: "Depósito", x: 59, z: 513, width: 16, depth: 35, height: 6 },
  { type: "predio", name: "Torre de controle (anexo)", x: -77, z: 577, width: 14, depth: 39, height: 5, group: "Torre" },
  { type: "torre", name: "Torre de controle", x: -66, z: 576, width: 8, depth: 8, height: 30, group: "Torre" },
  { type: "subestacao", name: "Subestação CPFL", x: 458, z: 530, width: 46, depth: 46, height: 6 },
  { type: "monumento", name: "Monumento Phenom", x: 148, z: 264, width: 10, depth: 10, height: 6 },
  { type: "monumento", name: "Réplica Super Tucano (Esquadrilha da Fumaça)", x: 287, z: 281, width: 12, depth: 12, height: 6 },
  { type: "cobertura", name: "Plataformas de ônibus", x: 362, z: 247, width: 111, depth: 10, height: 5, group: "Plataformas" },
  { type: "cobertura", name: "Plataformas de ônibus (leste)", x: 473, z: 247, width: 111, depth: 10, height: 5, group: "Plataformas" },
  { type: "predio", name: "Prédio 19", x: 171, z: 696, width: 99, depth: 72, height: 9 },
  { type: "servicos", name: "Centro de Serviços Aeronáuticos", x: -9, z: 733, width: 77, depth: 93, height: 9 },
];
