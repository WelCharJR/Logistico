# SDD ledger — plan: docs/superpowers/plans/2026-12-02-entrega-4-etapa-1-modelos-e-terreno.md
Spec: docs/superpowers/specs/2026-12-02-entrega-4-etapa-1-modelos-e-terreno-design.md (aprovado pelo Wel 02/12 13:40; plano aprovado 14:49)
Base: 46c08fb (branch entrega-3, sobre a entrega 3 em 88526e4). 174 testes. Pátio ?data=factory = 94 chamadas; teto 114.
Regras do Wel: lembrar os agentes das regras; Graphify; sem commit/push no repo dele; dependência nova só se realmente necessária (justificar).

## Pre-flight
| Par / Task | Produz → Consome | Achado |
|---|---|---|
| T1→T2 | buildingTypes/surfaces/ids → site.js, siteSurfaces | ok (T2 consome "tudo da Task 1") |
| T2→T3 | siteBounds, buildingBounds, surfacesOf → createSiteLayer | ok |
| T1/T2→T4 | isHangar, hangarsOf, OTHER_LIMITS, BUILDING_TYPES → cartão/varredura | ok |
| T2/T3→T5 | addSurface…, roadDraft, previewSurface/surfaceSelected → edição | ok; T3 e T5 mexem em createSiteLayer/useSiteScene (sequenciais) |
| T3/T5→T6 | casca/camada → troca por modelo | ok; T6 mexe em vite.config.js |
| cada task | texto coerente | não li cada passo por inteiro; a revisão por task é a rede |
Ruling: plugin de build em vite.config.js que apaga só dist/models/_test com fs.rmSync é aceito — é código do build, não comando de agente; o "nunca rm -rf" vale para comandos — custo se errado: trocar por pasta de modelos de teste fora de public/.
Ruling: regra de dependência relaxada pelo Wel (13:41) prevalece sobre "nenhuma dependência nova" do spec — custo: nenhum, o plano não prevê nenhuma.

Task 1: implementer dispatched (sonnet), BASE 46c08fb
Task 1 agent id: a87dfd42aafdafdba
Task 1: implementer done 9656d77 (189 tests); review pending
Task 1: complete (commits 46c08fb..9656d77, review clean)
Task 1: minor (deferred → Task 2): factory.js:96 ground: null regression (ver task-1-review.md)
Task 1: minor (deferred → Task 4): consumidores que supõem hangar (HangarCard.jsx:16, useLayoutStore.js:56/158) — é o escopo da Task 4
Task 2: implementer dispatched (sonnet), BASE 9656d77
Task 2: implementer done c3eaf1c..0441d70 (205 tests); review pending
Task 2: complete (commits 9656d77..0441d70, review clean)
Task 2: minor (deferred → Task 4): site.js updateOther checa colisão até em renomear/altura — prédio comum encostado não pode ser renomeado
Task 2: minor (deferred → Task 5): addSurface devolve null (UI trata); moveSurface/draftAdd aceitam NaN; retângulo sem rotation não re-encaixa na grade
Task 2: minor (deferred): clampTo duplicado (site.js/buildingTypes.js); teste surfaceAt sem retângulo girado; asserção trivial siteSurfaces.test.js:516
Task 3: implementer dispatched (opus), BASE 0441d70
Task 3 agent id: ad2ba80c5d3cd203d
Task 3: implementer done 4290eee (214 tests; 105 calls abertura, 116 pior vista aproximada, +19 novo); review pending
Task 3: complete (commits 0441d70..4290eee, review clean; orçamento +19 de +20 medido em 49 poses, pior 121 vs 102)
Ruling: marcações do terreno logo após cada camada (não todas no fim, como o brief pedia) aceitas — necessário porque o terreno não grava profundidade; a ordem continua subindo — custo se errado: só a ordem de desenho.
Task 3: minor (deferred → Task 5): fábrica sem terreno reconstrói a malha vazia a cada sync (surfacesOf devolve [] novo; createSiteLayer.js:533)
Task 3: minor (deferred): orçamento com folga de 1 chamada — Task 6 não pode adicionar chamadas fixas no pátio
Task 4: implementer dispatched (opus), BASE 4290eee
Decisão do Wel (02/12 15:28): a abertura do pátio enquadra os prédios (buildingBounds), não a pista inteira. Ruling: 'Enquadrar o pátio' também enquadra os prédios; afastar a câmera continua alcançando a pista inteira — vai para a Task 5 (mexe em useSiteScene) — custo se errado: trocar o limite usado no botão.
Task 4: implementer done cbf790c (218 tests); review pending
Task 4: complete (commits 4290eee..cbf790c, review clean)
Task 4: minor (deferred): 4 menores em task-4-review.md
Task 5: implementer dispatched (opus), BASE cbf790c
Task 5 agent id: a78b3726396655b31
Task 5: implementer done ae65d88 (222 tests; idle +16/+13/+13 em 3 poses); review pending
Task 5: complete (commits cbf790c..ae65d88, review clean; 1ª revisão interrompida, refeita)
Task 5: minor (deferred): 6 menores em task-5-review.md
Ruling: ⚠️ orçamento medido em só 3 vistas na Task 5 — a Task 7 refaz a medição nas várias vistas — custo se errado: achar estouro só no fim.
Task 6: implementer dispatched (opus), BASE ae65d88
Task 6 agent id: accec0428ff36dbcd
Task 6: implementer done e26a190 (236 tests); review pending
Task 6: complete (commits ae65d88..e26a190, review clean)
Task 6: minor (deferred): 5 menores em task-6-review.md (incl. rmdir de dist/models vazio vite.config.js:18-21; clique do pátio em malha escondida sitePointer.js:48)
Task 7 / final review: dispatched (opus), base 46c08fb
Final review: pronto após 1 correção; Important: arrastar em peça de terreno não selecionada move a peça (sitePointer.js:79, surfacePointer.js:14-16); +T5 #1 (toco de 1 m no duplo clique) e T5 #2 (Ctrl+Y/Ctrl+Shift+Z refaz com rascunho aberto). Orçamento: +19 máx em 232 poses. Regressão E3 ok. Fix wave → implementer a78b3726396655b31, FIX_BASE e26a190
Final fix wave: implementer done a87a997 (237 tests); scoped re-review pending
Final fix wave: re-review clean (3/3 addressed; commits e26a190..a87a997)
