# Entrega 4, etapa 2 — Planta de Gavião Peixoto como fábrica padrão: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O app abre pela primeira vez na planta de Gavião Peixoto (prédios, pista, pista de terra, taxiways, ruas, rotatória, estacionamento e plataformas de ônibus, em escala real e posição aproximada), com kanbans de exemplo em quatro hangares e um botão para voltar a ela.

**Architecture:**
- **Domain:**
  - Tipos novos de prédio (`pintura`, `fabrica_moveis`, `subestacao`, `monumento`, `cobertura`) e de terreno (`bus_stop`, `dirt_runway`); pista até 5000 × 60; `HALL_LIMITS` 300 × 200.
  - Campo opcional `group` nos prédios: prédios do mesmo grupo não colidem entre si.
  - A planta é dado puro em `domain/demo/` (prédios e terreno em arquivos separados, sem ids), montada por `gaviaoPeixotoFactory()`, que numera os ids pela posição e põe os kanbans de exemplo.
- **Cena:** uma casca de uma malha por tipo novo (no estilo de `buildOtherShell`) e as duas peças novas no terreno de uma malha só. Se a planta passar de 200 chamadas de desenho, as cascas que não são hangar são juntadas por tipo (Task 5).
- **App:** `loadFactory` sem nada salvo (ou com dado inválido) devolve a planta. O menu "Fábrica" do pátio restaura a planta com `HoldButton`, limpa os históricos e o hangar guardado. `demoFactory()` vira `?data=demo`.
- **Orçamento medido hoje** (etapa 1, Chrome swiftshader 1440×900): `?data=factory` 94 chamadas, `?data=factory-terrain` dentro de 114. Hangar ≈ 9 chamadas, outro prédio 3 (malha, sombra, rótulo), terreno 1.

**Tech Stack:** React 18, Vite 5, Three.js 0.187 (`mergeGeometries` de `three/addons`), lucide-react 0.383, node:test, Python Playwright e Pillow (só nas ferramentas fora do repositório).

**Spec:** `docs/superpowers/specs/2026-12-02-entrega-4-etapa-2-planta-gaviao-peixoto-design.md` (as "Decisões tomadas na revisão do design" valem como regra). Spec anterior: `docs/superpowers/specs/2026-12-02-entrega-4-etapa-1-modelos-e-terreno-design.md`. Respostas às perguntas do construtor: `.superpowers/builder-check-e4e2.md` (já incorporadas no spec).

(Os caminhos abaixo são relativos a `src/projects/logistica/` quando não começam com `src/`, `docs/` ou `/`.)

## Global Constraints

- Dependência nova só se for realmente necessária: o implementador justifica no relatório por que o que já existe (three, three/examples/jsm, código próprio) não resolve, e o revisor confere. Este plano não prevê nenhuma.
- Camadas app → ui → scene → domain. O domain não usa React, Three nem lucide. `dev/` só é importado por `app/`. Cada arquivo que não é teste tem no máximo 300 linhas (`architecture.test.js`).
- Testes com `node --test` (`npm test`). Os 237 testes do HEAD `9df84d3` continuam passando (o spec fala em 239; a contagem real no HEAD é 237). Um teste existente só muda quando o comportamento muda de propósito, e o relatório diz qual mudou e por quê.
- A interface fica em português, sem exclamação, no padrão visual atual (`log-card`, `log-pop`/`log-menu`, `log-range`, `log-switch`, `log-seg`, `HoldButton` para ações destrutivas).
- As caixas dos kanbans continuam azuis (padrão da empresa). Estantes e caixas continuam em código.
- **Imagens de referência:** as de `/home/claude/tools/gpx/` (Google Maps) nunca entram no repositório nem no app, nem recortadas nem convertidas. Capturas e montagens de comparação ficam em `/home/claude/tools/e42/`.
- **Dados:**
  - Uma fábrica `version: 2` sem os campos novos (`group`, tipos novos) carrega igual.
  - Ids: `H-NN` para hangar, `P-NN` para os outros prédios, `S-NN` para as peças de terreno.
  - Limite de 500 peças. Uma fábrica sem nenhum hangar é inválida, ao carregar e ao importar.
  - Uma fábrica já salva no navegador nunca é trocada pela planta sem o usuário pedir.
- **Camadas do terreno:**
  - Alturas: grama −0,02; pavimento e estacionamento 0,00; pista, taxiway, pista de terra e ponto de ônibus 0,01; rua 0,02; marcações +0,005.
  - O terreno recebe sombra e não projeta.
  - A colisão (6 m livres) continua só entre prédios, e não vale entre prédios do mesmo `group`.
- **Medidas e grade:**
  - Ruas de 4 a 30 m de largura (padrão 8), com pontos na grade de 1 m.
  - Retângulos de terreno: no mínimo 4 m. No máximo, pista e pista de terra vão a 5000 × 60 e os outros a 800 × 800. Grade de 1 m. Giram em passos de 5° (Shift+R) ou de 90° (R).
  - Hangar: `HALL_LIMITS = { width: [40, 300], depth: [30, 200] }`, medidas pares. Outros prédios: `OTHER_LIMITS` não muda (8–200 × 8–200 × 3–40).
- **Orçamento de desenho:** na planta padrão, na vista de abertura e depois de "Enquadrar o pátio", no máximo 200 chamadas (`__site.stats().calls`), contando sombras e rótulos.
- **Repositório e entrega:**
  - Commits só locais no sandbox (nunca push). Subagentes nunca commitam arquivos de `.superpowers/`.
  - Nunca usar `git reset --hard`, `git clean` ou `rm -rf`.
  - A entrega ao Wel é por cópia em CRLF, no fim.
- **Consultas de código:** usar o Graphify (`repository_id: "WelCharJR/Logistico"`) e ler o arquivo atual quando o índice estiver atrás do HEAD.
- **Fumaça (toda task que mexe na tela):**
  - Servidor: `nohup npx vite --port 5175 --strictPort > /tmp/dev.log 2>&1 &`.
  - Navegador: Python Playwright com `chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])`, viewport 1440×900, contexto novo (sem `localStorage`) quando o passo pede a planta. Ajudantes em `/home/claude/tools/e41t3/t4common.py` (`open_page`, `SHELL_XY`, `site_cam`).
  - Sem `pageerror` e sem erro no console.
  - Scripts e capturas em `/home/claude/tools/e42/`, fora do repositório.

## Review Focus

1. **Restaurar com coisas abertas:**
   - Com o rascunho de rua ativo, um cartão aberto ou o hangar guardado em cache, restaurar cancela o rascunho, fecha o cartão e desmonta o hangar guardado. Ctrl+Z logo depois diz "Nada para desfazer.".
   - Soltar o `HoldButton` antes dos 2 s não restaura nada; o painel não fecha ao pressionar.
   - Fumaça na Task 4.
2. **Partes encostadas (`group`):**
   - Arrastar uma ala junto do prédio principal do mesmo grupo é aceito; um prédio de outro grupo continua precisando de 6 m.
   - Ctrl+Z e Ctrl+Y de movimentos na planta não dão "Não cabe aqui" por causa das partes encostadas.
   - `group` inválido (número, texto com mais de 40 caracteres) é descartado ao carregar e ao importar.
   - Testes na Task 1.
3. **Hangares maiores que 160 × 120:**
   - Entrar no maior hangar da planta: a câmera interna enquadra o salão, o piso e a estrutura aparecem inteiros e o maior quadro da entrada fica abaixo de 50 ms.
   - O cartão do hangar e o painel "Tamanho do hangar" vão até 300 × 200.
   - Fumaça na Task 4 e regressão na Task 6.
4. **A planta guardada no navegador e no backup:**
   - A planta com os kanbans de exemplo fica abaixo de `STORAGE_WARN_CHARS`: a primeira abertura não mostra aviso de armazenamento.
   - Exportar e importar o backup da planta devolve a mesma fábrica, com `group` e tipos novos.
   - Testes na Task 4.
5. **Pista de 5 km e terreno sobreposto:**
   - "Enquadrar o pátio" mostra os prédios; afastar a câmera alcança as duas cabeceiras.
   - Pista de terra, ponto de ônibus, ruas largas e o estacionamento girado sobre o pavimento não piscam, de perto e de longe.
   - Fumaça nas Tasks 2 e 3.

---

### Task 1: Dados — tipos novos, limites e `group`

**Files:**
- Modify: `domain/factory/buildingTypes.js`, `buildingTypes.test.js`, `domain/factory/surfaces.js`, `surfaces.test.js`, `domain/factory/factory.js`, `factory.test.js`, `domain/factory/site.js`, `site.test.js`, `domain/factory/siteSurfaces.js`, `siteSurfaces.test.js`, `domain/factory/backup.test.js`, `domain/hangar/hallSize.js`, `hallSize.test.js`

**Interfaces:**
- Produces:
  - `BUILDING_TYPES` ganha (`size = [largura, profundidade, altura]`):

    | tipo | label | size |
    |---|---|---|
    | `pintura` | "Pintura" | [60, 40, 14] |
    | `fabrica_moveis` | "Fábrica de móveis" | [60, 40, 10] |
    | `subestacao` | "Subestação" | [30, 20, 6] |
    | `monumento` | "Monumento" | [10, 10, 6] |
    | `cobertura` | "Cobertura" | [40, 10, 5] |

  - `SURFACE_KINDS` ganha `bus_stop: { label: "Ponto de ônibus", size: [40, 15], max: [800, 800] }` e `dirt_runway: { label: "Pista de terra", size: [1800, 30], max: [5000, 60] }`; `runway.max` passa a `[5000, 60]`.
  - `SURFACE_LAYERS = [["pavement", "parking"], ["runway", "taxiway", "dirt_runway", "bus_stop"], ["road"]]` (de baixo para cima), exportado de `surfaces.js`. `surfaceAt` em `siteSurfaces.js` usa essa lista invertida (substitui o `LAYERS` local); a Task 2 usa a mesma lista no desenho.
  - `HALL_LIMITS = { width: [40, 300], depth: [30, 200] }`. `HALL_PRESETS` não muda.
  - `groupOf(raw) → string | undefined`, em `buildingTypes.js`: texto não vazio de até 40 caracteres, senão `undefined`.
  - `group` é opcional em todo prédio: `makeBuilding(type, { ..., group })`, `makeHangar(layout, { ..., group })` e o sanitize dos dois tipos só põem a chave quando `groupOf` devolve texto (prédio sem grupo continua sem a chave, para não mudar os `deepEqual` de hoje).
  - Em `site.js`: `sameGroup(a, b) → boolean` (os dois com `group` e iguais). `collides` (e por ela `canPlace`, `moveBuilding`, `addBuilding`, `updateBuilding`) e o `overlapPairs` de `restoreSiteChecked` ignoram pares do mesmo grupo.

- [ ] **Step 1: Write the failing tests**

```js
test("tipos novos de prédio com label e size", () => { /* BUILDING_TYPES.cobertura deepEqual { label: "Cobertura", size: [40, 10, 5] }; typeOf("subestacao") === "subestacao" */ });
test("pista e pista de terra até 5000×60; ponto de ônibus até 800×800", () => { /* runway 9999×999 → [5000, 60]; dirt_runway idem; bus_stop sem medidas → [40, 15] */ });
test("SURFACE_LAYERS: pista de terra e ponto de ônibus na camada da pista", () => {});
test("surfaceAt: ponto de ônibus vence pavimento; rua vence pista de terra", () => {});
test("HALL_LIMITS 300×200: sanitizeHall prende em 300 e 200", () => { /* { width: 9999, depth: 9999 } → { width: 300, depth: 200 } */ });
test("group: texto até 40 fica; número, vazio e 41 caracteres somem", () => { /* sanitizeFactory: hangar e prédio; sem group → !("group" in b) */ });
test("mesmo grupo encosta; grupo diferente ou sem grupo precisa de 6 m", () => { /* dois prédios a 0 m: group "A"/"A" → moveBuilding ok; "A"/"B" → null; "A"/sem → null */ });
test("restoreSiteChecked não recusa a foto por pares do mesmo grupo", () => { /* foto com a ala encostada (mesmo grupo) e um movimento desfeito → não null */ });
test("backup leva group e tipos novos", () => { /* readBackup(makeBackup(f)) mantém group, type "cobertura" e kind "bus_stop" */ });
```

Testes que mudam de propósito: `surfaces.test.js` ("pista até 3500×60" → 5000×60) e `hallSize.test.js` (`depth: 9999` → 200).

- [ ] **Step 2:** `npm test`. Os testes novos falham.
- [ ] **Step 3:** Implementar as interfaces acima.
- [ ] **Step 4:** `npm test` passando, com o total maior que 237.
- [ ] **Step 5:** Commit `feat: tipos de prédio e terreno da planta, limites maiores e grupos sem colisão`.

### Task 2: Desenho e menus dos tipos novos

**Files:**
- Create: `scene/site/shellParts.js` (as primitivas `box`, `paint`, `prism`, `windows`, `sawtooth`, `fixWinding`, `flip`, `SLAB`, `C`, saídas de `buildOtherShell.js`), `scene/site/plantShellTypes.js` (as cascas dos 5 tipos novos)
- Modify: `scene/site/buildOtherShell.js`, `buildOtherShell.test.js`, `scene/site/terrainGeometry.js`, `terrainGeometry.test.js`, `ui/site/SiteAddMenus.jsx`, `app/useSiteActions.js` (só `FEMININE`), `dev/siteDatasets.js`

**Interfaces:**
- Consumes: `BUILDING_TYPES`, `SURFACE_KINDS`, `SURFACE_LAYERS` (Task 1).
- Produces:
  - `PLANT_SHELLS = { pintura, fabrica_moveis, subestacao, monumento, cobertura }`, cada um `(parts, { hx, hz, top }) => void`, com a mesma assinatura dos `TYPES` de `buildOtherShell.js`, que os junta aos seus. `buildOtherShell(building)` continua com exatamente 1 malha e a caixa `width × height × depth`.
    - **Cobertura:** laje do telhado de 0,4 m no topo, pilares quadrados de 0,4 m só nas linhas `z = ±(hz − 0,3)`, nas pontas e a cada no máximo 12 m. Sem paredes.
    - **Monumento:** base baixa (até 1/4 da altura) e uma forma simples em cima (cunha, haste ou prisma inclinado), sem desenhar avião.
    - **Subestação:** pátio cercado (mureta baixa no perímetro), caixas de transformador e uma casinha de comando.
    - **Pintura e fábrica de móveis:** galpões distinguíveis entre si e dos tipos da etapa 1 (forma do telhado e cor a critério, no estilo atual).
  - `TERRAIN_Y` ganha `dirt_runway: 0.01` e `bus_stop: 0.01`. `buildTerrainGeometry` usa `SURFACE_LAYERS` no lugar do `LAYERS` local.
    - **Pista de terra:** cor de terra (`#b5774a`), sem marcações.
    - **Ponto de ônibus:** cor de pavimento claro, faixa amarela longitudinal a 3,5 m da borda `+z` local e linhas amarelas transversais a cada 15 m nessa faixa (vagas de ônibus).
  - `SiteAddMenus`: ícones `Bus` (ponto de ônibus) e `Mountain` (pista de terra); os prédios novos entram sozinhos pelo `BUILDING_TYPES`.
  - `useSiteActions`: `FEMININE` ganha `dirt_runway` ("Pista de terra criada…"); "Ponto de ônibus criado…".
  - `?data=factory-terrain` ganha P-07…P-11 (um de cada tipo novo, na mesma fileira em z = −90), um `bus_stop` S-07 e um `dirt_runway` S-08.
  - `MODEL_CATALOG` já lista os tipos novos com `url: null` (vem do `BUILDING_TYPES`); aqui entra só o teste.

- [ ] **Step 1: Write the failing tests**

```js
test("casca de cada tipo (12): 1 malha, tamanho do prédio, cores diferentes entre tipos", () => { /* amplia o teste de hoje para os 5 novos */ });
test("cobertura 8 m de largura: só 4 pilares; raio horizontal a meia altura pelo centro não acerta nada", () => { /* Raycaster de (0, h/2, -50) para +z, com a casca girada 0 */ });
test("terreno: pista de terra e ponto de ônibus em y 0,01, sem piscar com o pavimento", () => { /* pelo y dos triângulos; pista de terra sem triângulos de marcação */ });
test("catálogo lista os tipos novos sem modelo", () => { /* MODEL_CATALOG.monumento.url === null; entryFor({ type: "monumento" }) === null */ });
```

- [ ] **Step 2:** Os testes falham. **Step 3:** Implementar. `buildOtherShell.js`, `shellParts.js` e `plantShellTypes.js` com até 300 linhas cada.
- [ ] **Step 4:** `npm test` e `npx vite build` passando.
- [ ] **Step 5: Medir e fumaça.** Em `?data=factory-terrain`:
  - `__site.stats().calls ≤ 129` (114 da etapa 1 + 3 por tipo novo). Anotar o número.
  - Os 11 tipos se distinguem na captura; a cobertura mostra o vão sob o telhado.
  - Pista de terra e ponto de ônibus sem piscar, com zoom no máximo e no mínimo.
  - "+ Prédio › Cobertura" e "+ Terreno › Ponto de ônibus" criam a peça; o cartão abre; Ctrl+Z desfaz.
- [ ] **Step 6:** Commit `feat: cascas e terreno dos tipos novos da planta`.

### Task 3: Medição da planta e dados de Gavião Peixoto

**Files:**
- Create:
  - `domain/demo/gpxBuildings.js` (`GPX_BUILDINGS`), `domain/demo/gpxTerrain.js` (`GPX_SURFACES`), cada um com até 300 linhas (dividir em `gpxTerrainRoads.js` se passar)
  - `domain/demo/gaviaoPeixoto.js`, `gaviaoPeixoto.test.js`
  - Fora do repositório: `/home/claude/tools/e42/medidas.py`, `/home/claude/tools/e42/topo.py`
- Modify: `dev/siteDatasets.js`, `dev/worstCase.js` (`?data=planta`)

**Interfaces:**
- Consumes: Task 1 (tipos, limites, `group`), Task 2 (desenho, para a comparação).
- Produces:
  - `GPX_BUILDINGS`: lista sem ids de `{ type, name, x, z, width, depth, height?, rotation?, group?, examples? }`. `examples` (só nos hangares 2, 9, 10 e 11) é usado pela Task 4; aqui fica ausente.
  - `GPX_SURFACES`: lista sem ids no formato de `sanitizeSurface`.
  - `numberByPosition(list, prefix) → list com id`: ordena por `[Math.round(z / 20), x]` (norte antes de sul, depois oeste antes de leste, com faixas de 20 m) e numera `${prefix}-01…`. É usada para os hangares (`H`), os outros prédios (`P`) e o terreno (`S`).
  - `gaviaoPeixotoFactory() → factory` (`version: 2`), já passada por `sanitizeFactory` sem perdas.
  - `?data=planta` ("Planta de Gavião Peixoto") em `dev/siteDatasets.js`: mostra a planta sem tocar no que está salvo.
- **Convenção:** x para leste, z para sul (norte da imagem = −z), metros. **Origem no centro do salão principal do G-1350 (10)**. Giro em graus, convenção de `site.js`. Hangares com giro 0 (largura de leste a oeste, portões virados para a pista e para o leste).
- **O que entra** (lista fechada do spec):
  - **Hangares (6):** 2 "Montagem final KC-390"; 9 "Estrutura ST/KC-390 e montagem final ST"; 10 "G-1350 Logística"; 11 "G-1340 Aviões comerciais"; 15 "G-1160"; "G-1342". Só o salão retangular maior de cada um é hangar; as alas viram prédios com o mesmo nome e sufixo ("G-1340 Aviões comerciais (ala leste)") e o `group` do hangar.
  - **Outros:** 7 Pintura (`pintura`); 3 e 6 FME (`fabrica_moveis`, nomes "FME (…)"); 12 "Refeitório"; 14 "COBE (Corpo de Bombeiros)" (`bombeiros`, o prédio pequeno do marcador); 17 "Auditório"; 13 "SAAB–Embraer" (`escritorio`); 20 "Centro de Serviços Aeronáuticos" (`servicos`); 21 "Subestação CPFL" (`subestacao`); "G-1190B Recepção" (`escritorio`); "Monumento Phenom" e "Réplica Super Tucano (Esquadrilha da Fumaça)" (`monumento`); "Plataformas de ônibus" (`cobertura`); 1, 4, 5, 8, 19 e os prédios claros sem número (como o galpão grande ao lado do COBE) como `predio` ou pavimento, pela imagem.
  - **Terreno:** pista principal (`runway` 4967 × 45, giro de norte a sul), pista de terra (`dirt_runway` 1800 m, a oeste, paralela) e a ligação de terra até a cabeceira, os caminhos de terra a leste perto do 20, taxiways e ligações com o pátio, o pátio de aeronaves 16 (`pavement`), a área de giro no meio da pista, o estacionamento 18 (um ou mais `parking` girados), as plataformas de ônibus (`bus_stop`), as ruas internas (8 a 10 m), a rotatória (`road` fechada) e a estrada à direita (`road` de 12 m).

- [ ] **Step 1: Escalas.** Em `/home/claude/tools/e42/medidas.py`, com Pillow (recortes ampliados para ler os pixels):
  - `pista-completa.png`: m/px = 4967 / comprimento da pista em px (esperado ≈ 6 m/px).
  - `visao-geral.png`: m/px por uma base longa vista nas duas imagens (do topo do 2 ao marcador do 20), conferida pela largura da pista (45 m, esperado ≈ 2,2 m/px).
  - `perto-sul.png`: m/px pelos dois KC-390 de baixo (35,2 m de comprimento, 35,05 m de envergadura), esperado ≈ 0,45 m/px. `perto-norte.png` e `perto-centro.png`: por prédios que aparecem também em `perto-sul.png` ou na visão geral.
  - Anotar a tabela de escalas (imagem, régua, px, m/px) no relatório.
- [ ] **Step 2: Medidas.** Em `medidas.py`, para cada prédio e peça: imagem usada, cantos em px, e o resultado em metros na convenção acima (as aproximações nas imagens de perto, a visão geral para ligar as posições, `pista-completa.png` e `pista-de-terra.png` para pista, pista de terra e z da pista). O script imprime as entradas de `GPX_BUILDINGS` e `GPX_SURFACES`. Anotar no relatório a tabela final (nome, tipo, x, z, largura, profundidade, giro, imagem).
- [ ] **Step 3: Write the failing tests** (`gaviaoPeixoto.test.js`)

```js
test("planta: sanitizeFactory sem perdas e nada preso nos limites", () => { /* dropped 0; cada prédio igual depois do sanitize (medidas pares no hangar, dentro de OTHER_LIMITS) */ });
test("planta: 6 hangares com os nomes do spec; G-1350 na origem", () => { /* hangarsOf; o "G-1350 Logística" com x 0, z 0 */ });
test("planta: os lugares do spec estão lá, com o tipo certo", () => { /* lista de { name, type } do spec, incluindo os 5 tipos novos */ });
test("planta: sem colisão entre grupos diferentes ou sem grupo", () => { /* todo par com !sameGroup → !overlaps */ });
test("planta: ids pela posição", () => { /* numberByPosition: H-01 é o mais ao norte; mesma faixa → oeste primeiro; P e S idem */ });
test("planta: pista 4967×45 a oeste dos prédios, com os prédios no terço norte", () => { /* runway.x + 22,5 < menor x dos hangares; z médio dos prédios no terço norte do vão da pista */ });
test("planta: pista de terra de 1800 m a oeste da principal, paralela (±5°)", () => {});
test("planta: estrada de 12 m, rotatória fechada, ponto de ônibus e até 500 peças", () => {});
```

- [ ] **Step 4:** Os testes falham. **Step 5:** Escrever os arquivos de dados (cada um começa com um comentário curto: convenção, origem e escalas usadas, sem copiar nada das imagens) e `gaviaoPeixoto.js`. **Step 6:** `npm test` e `npx vite build` passando.
- [ ] **Step 7: Comparação com as imagens.** `/home/claude/tools/e42/topo.py` abre `?data=planta`, desenha a vista de cima e monta lado a lado e sobreposta (50 %) com `visao-geral.png`, na mesma escala e com a origem no mesmo pixel. A vista de cima sai assim, num `page.evaluate`:

```js
() => { const s = window.__site; const cam = s.camera.clone(); const fog = s.scene.fog; s.scene.fog = null;
  cam.fov = 20; cam.far = 1e5; cam.position.set(CX, H, CZ); cam.up.set(0, 0, -1); cam.lookAt(CX, 0, CZ); cam.updateProjectionMatrix();
  s.renderer.render(s.scene, cam); const url = s.renderer.domElement.toDataURL("image/png"); s.scene.fog = fog; return url; }
```

  (`H` escolhido para a escala bater: metros por px na tela = `2 · H · tan(fov/2) / altura do canvas`.) Gerar também a sobreposição com `pista-completa.png` (pista inteira) e as três de perto. Conferir: cada prédio a até 10 m da imagem (≈ 5 px na visão geral). Corrigir o dado e repetir até bater; anotar no relatório os nomes dos arquivos de `/home/claude/tools/e42/` e os desvios que ficaram.
- [ ] **Step 8: Fumaça.** Em `?data=planta`: a abertura enquadra os prédios (não a pista inteira); afastar alcança as duas cabeceiras; nada pisca; clicar num prédio abre o cartão certo; arrastar uma ala até encostar no principal do grupo é aceito, e um prédio de outro grupo não encosta.
- [ ] **Step 9:** Commit `feat: planta de Gavião Peixoto (dados medidos)`.

### Task 4: Planta como fábrica padrão, kanbans de exemplo e "Restaurar planta padrão"

**Files:**
- Create: `domain/demo/exampleKanbans.js`, `exampleKanbans.test.js`, `ui/site/FactoryMenu.jsx`, `app/backupFile.js`
- Modify: `domain/demo/gpxBuildings.js` (`examples` nos hangares 2, 9, 10 e 11), `domain/demo/gaviaoPeixoto.js`, `gaviaoPeixoto.test.js`, `app/factoryStorage.js`, `factoryStorage.test.js`, `app/useHangarTransition.js`, `app/App.jsx`, `app/SiteScreen.jsx`, `app/useHangarActions.js`, `ui/shell/TopBar.jsx`, `styles/15-site.css`, `dev/worstCase.js`

**Interfaces:**
- Consumes: `gaviaoPeixotoFactory` (Task 3); `demoHangar(kanbans, now)` e `makeSlots` (existentes); `PLACE`, `rectsOverlap` (`domain/hangar/placement.js`); `minHallFor`; `makeBackup`; `replaceFactory` (`useLayoutStore`).
- Produces:
  - `exampleKanbans(hall, { names, count }, now = Date.now()) → kanban[]`.
    - `count` preso em 0…40. Ids `K-01…`; nomes ciclando `names` com número ("Fixadores fuselagem 1"…).
    - Grade junto da parede do fundo (−z): passo de 8 m em x e 6 m em z, colunas `max(1, floor((width − 24) / 8))`, centradas em x, a primeira fileira em `z = −depth/2 + 10`, giro 0.
    - Caixas por `demoHangar` (o gerador de conteúdo e de situações de estoque que já existe).
  - `examples` em `GPX_BUILDINGS`: `{ names, count }`, com 16 kanbans no 2, 16 no 9, 24 no 10 e 12 no 11. `gaviaoPeixotoFactory(now = Date.now())` monta o `content` desses hangares com `exampleKanbans`; áreas e caminhos vazios; os outros hangares vazios.
  - `loadFactory`: nos dois retornos `source: "new"`, a fábrica é `gaviaoPeixotoFactory()`. `demoFactory()` sai do `factoryStorage.js`.
  - `?data=demo` ("Demonstração de 2 hangares") em `dev/worstCase.js`: `{ key, factory: demoFactory() }`.
  - `downloadBackup(factory, now = new Date())` em `app/backupFile.js`: o que hoje está dentro de `exportBackup` em `useHangarActions`, que passa a chamar esta função.
  - `useHangarTransition` ganha `forget()`: esquece o hangar guardado (`lastRef.current = null`); `hangarId` passa a `null` e o `HangarScreen` escondido desmonta.
  - `App`: `restoreDefault = () => { transition.forget(); store.replaceFactory(gaviaoPeixotoFactory()); }`, passado ao `SiteScreen` como `onRestoreDefault`.
  - `SiteScreen`: ao restaurar, `road.cancel()`, `setSelected(null)`, chama `onRestoreDefault`, aviso "Planta padrão restaurada." e, quando a fábrica nova chega (efeito em `factory` com uma marca de pendente), `frameRef.current()`. Exportar no menu: `downloadBackup(factory)` e o aviso "Backup da fábrica exportado.".
  - `FactoryMenu({ onRestoreDefault, onExportBackup })`, em `TopBar` no modo pátio, antes do `SiteAddMenus`:
    - Botão `log-btn ghost` com o ícone `Factory` e o texto "Fábrica"; abre um painel `log-pop log-factory-pop` (fecha com Esc ou clique fora pelo `useDismiss`; pressionar dentro não fecha).
    - Painel: título "Planta padrão"; texto "Volta para a planta de Gavião Peixoto. Substitui a fábrica inteira, incluindo o conteúdo dos hangares. Exporte um backup antes se quiser guardar a fábrica atual."; botão "Exportar backup" (`log-btn ghost`); `HoldButton` `log-btn danger` com o texto "Restaurar planta padrão", `label` "Segure para restaurar a planta padrão" e `title` "Segure 2 s para restaurar (não dá para desfazer)". Ao confirmar, o painel fecha.

- [ ] **Step 1: Write the failing tests**

```js
test("exampleKanbans: até 40, sem sobrepor, dentro do salão, junto do fundo", () => { /* count 99 → 40; nenhum par com rectsOverlap; minHallFor ≤ hall; todo z < 0 */ });
test("exampleKanbans: mesmo resultado para o mesmo now; caixas preenchidas", () => {});
test("planta: kanbans só nos hangares 2, 9, 10 e 11 (16, 16, 24, 12)", () => {});
test("planta guardada fica abaixo do aviso de armazenamento", () => { /* JSON.stringify(gaviaoPeixotoFactory()).length < STORAGE_WARN_CHARS */ });
test("backup da planta volta igual", () => { /* readBackup(JSON.parse(JSON.stringify(makeBackup(f, now)))) deepEqual f */ });
test("sem nada salvo, ou com dado inválido: a planta de Gavião Peixoto", () => { /* source "new"; hangarsOf(...).length === 6 */ });
test("fábrica salva continua a dela (a demonstração de 2 hangares não vira planta)", () => { /* FACTORY_KEY = demoFactory() → source "v2", ids ["H-01", "H-02"] */ });
```

Teste que muda de propósito: `factoryStorage.test.js` "sem nada salvo" (esperava o H-01 com 3 kanbans; agora espera a planta).

- [ ] **Step 2:** Os testes falham. **Step 3:** Implementar. **Step 4:** `npm test` e `npx vite build` passando; todo arquivo com até 300 linhas.
- [ ] **Step 5: Fumaça** (contexto novo, sem `?data=`):
  - (a) Abre no pátio com a planta, enquadrando os prédios, sem aviso de armazenamento. Recarregar mantém.
  - (b) Entrar nos hangares 2, 9, 10 e 11: kanbans na faixa do fundo, caixas azuis; entrar no maior hangar da planta com o maior quadro abaixo de 50 ms, salão inteiro enquadrado. O cartão do hangar vai até 300 × 200.
  - (c) Mexer na planta (mover um prédio, apagar uma rua), entrar e sair de um hangar (fica guardado), começar uma rua e abrir "Fábrica": soltar o `HoldButton` antes dos 2 s não faz nada; segurar restaura, o rascunho some, o cartão fecha, aparece "Planta padrão restaurada.", a câmera enquadra a planta e Ctrl+Z diz "Nada para desfazer.". `document.querySelectorAll('.log-app').length === 1` (o hangar guardado saiu).
  - (d) "Exportar backup" no painel baixa o arquivo; importá-lo (gaveta "Materiais" › "Restaurar backup") devolve a mesma planta.
  - (e) Num contexto com a `demoFactory()` gravada em `localStorage`, o app abre nela; restaurar troca pela planta.
  - (f) `?data=demo` abre os 2 hangares e não grava; `?data=factory` e `?hangar=H-02` continuam funcionando.
- [ ] **Step 6:** Commit `feat: planta de Gavião Peixoto como fábrica padrão e botão para restaurá-la`.

### Task 5: Orçamento de desenho da planta

**Files:**
- Fora do repositório: `/home/claude/tools/e42/calls.py`
- Só se a medida passar de 200: Create `scene/site/shellBatches.js`, `shellBatches.test.js`; Modify `scene/site/siteShells.js`, `scene/site/createSiteLayer.js`, `createSiteLayer.test.js`, `scene/site/buildOtherShell.js`, `domain/demo/gpxTerrain.js`

**Interfaces:**
- Consumes: a planta (Task 4) e `window.__site.stats()`.
- Produces (só se precisar, nesta ordem, parando assim que a medida fica em até 200):
  1. `createShellBatches(root) → { sync(entries, exclude: Set<id>), dispose() }`: uma malha por tipo que não é hangar, com as geometrias das cascas desse tipo em coordenadas do mundo (`castShadow` e `receiveShadow`), refeita só quando muda a lista ou a pose. As malhas de cada prédio ficam com `visible = false`, mas continuam no grupo (o `Raycaster` não olha `visible`, então clique e arrasto seguem iguais). Ficam fora do lote, com a malha própria visível: o prédio selecionado, o que está sendo arrastado, os escondidos e os que têm modelo.
  2. `castShadow = false` nas cascas de `monumento`, `cobertura` e `subestacao`.
  3. Juntar no dado peças de pavimento vizinhas que formam um retângulo só.

- [ ] **Step 1: Medir.** `calls.py`: contexto novo, `http://localhost:5175/`, 9 s, `__site.stats().calls` e a divisão (malhas, sombras, rótulos, como `/home/claude/tools/e41t3/breakdown.py`); clicar em "Enquadrar o pátio", 3 s, medir de novo. Anotar os dois números no relatório.
- [ ] **Step 2:** Se os dois ficarem em até 200, ir para o Step 6.
- [ ] **Step 3: Write the failing test** (só com o lote)

```js
test("lote por tipo: 3 refeitórios desenham 1 malha; o selecionado sai do lote; o clique acha cada um", () => {});
```

- [ ] **Step 4:** Implementar o item 1 e medir; se ainda passar, o 2; depois o 3. `npm test` e `npx vite build` passando.
- [ ] **Step 5: Fumaça:** selecionar, arrastar, girar e apagar um refeitório e um monumento da planta; Ctrl+Z; a casca do arrastado acompanha o mouse e o lote não deixa cópia parada.
- [ ] **Step 6:** Commit `perf: orçamento de desenho da planta` (com código) ou só anotar a medida no relatório (sem código).

### Task 6: Revisão final, regressão e entrega

- [ ] **Step 1:** `npm test` e `npx vite build`. Repetir as fumaças das Tasks 2 a 5 e a medida da Task 5 (≤ 200 na abertura e no "Enquadrar o pátio").
- [ ] **Step 2: Regressão:**
  - Em `?data=factory-many`, entrar e sair do H-01 com o maior quadro abaixo de 50 ms; 10 idas e voltas com no máximo 2 contextos WebGL.
  - Busca "NAS1097" no pátio da planta acha os hangares com kanbans de exemplo.
  - As caixas dos kanbans continuam azuis.
  - `?data=factory-terrain` dentro de 129 chamadas.
- [ ] **Step 3: Nada das imagens no repositório:** `git diff --name-only origin/main | grep -Ei '\.(png|jpe?g|webp)$'` não mostra nada, e nenhum arquivo de `domain/demo/` cita `gpx/` além do comentário de escalas.
- [ ] **Step 4: Entrega.**
  - Copiar para a pasta do Wel, em CRLF, os arquivos alterados e criados desde `origin/main` (`git diff --name-only --no-renames --diff-filter=AM origin/main`), sem `.superpowers/` e sem `public/models/_test/`. Conferir que nada foi apagado.
  - Avisar o Wel: quem já tem fábrica salva (inclusive ele) continua com ela; para ver a planta, "Fábrica › Restaurar planta padrão" (exportar um backup antes).
  - Commit sugerido para o Wel: `feat: planta de Gavião Peixoto como fábrica padrão (entrega 4, etapa 2)`.
