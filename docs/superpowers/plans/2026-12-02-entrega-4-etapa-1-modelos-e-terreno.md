# Entrega 4, etapa 1 — Catálogo de modelos, novos prédios e terreno: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O pátio ganha seis tipos novos de prédio e peças de terreno (ruas ponto a ponto com anel, pista, taxiway, pavimento e estacionamento), tudo editável, com desfazer e backup. Também ganha um catálogo de modelos 3D com encaixe e queda para o desenho em código.

**Architecture:**
- **Domain:**
  - O domain ganha os tipos de prédio (`buildingTypes.js`) e as peças de terreno (`surfaces.js`, `siteSurfaces.js`, `roadDraft.js`).
  - A fábrica continua `version: 2`. Os prédios que não são hangar não têm `content`, e as peças ficam em `site.surfaces`.
  - O encaixe de modelo é uma função pura em `domain/models/fitModel.js`.
- **Cena:**
  - Cada tipo novo tem uma casca de **uma malha**. O terreno inteiro é desenhado como **uma malha só**, com cores por vértice e as camadas na ordem dos triângulos. O material não grava profundidade e é desenhado logo depois do gramado, e por isso prédios e lajes desenhados depois sempre ficam por cima, sem piscar.
  - O carregador de modelos (`scene/models/`) troca a casca em código pelo modelo quando ele chega.
- **Orçamento de desenho:**
  - Cada casca nova custa 3 chamadas: a malha, a sombra dela e o rótulo. Os 6 tipos somam 18.
  - O terreno custa 1 chamada. O total fica em 19 de 20.
  - **Medido hoje** em `?data=factory`, no Chrome swiftshader a 1440×900 depois de 9 s: `__site.stats().calls = 94`. O limite com o conjunto de teste é **114**.

**Tech Stack:** React 18, Vite 5, Three.js 0.187 (`GLTFLoader` e `MeshoptDecoder` de `three/addons`), lucide-react, node:test.

**Spec:** `docs/superpowers/specs/2026-12-02-entrega-4-etapa-1-modelos-e-terreno-design.md` (as "Decisões tomadas na revisão do design" valem como regra). Spec mãe: `docs/superpowers/specs/2026-12-01-fabrica-multi-hangar-design.md`.

## Global Constraints

- Dependência nova só se for realmente necessária: o implementador justifica no relatório por que o que já existe (three, three/examples/jsm, código próprio) não resolve, e o revisor confere. Este plano não prevê nenhuma. O gltf-transform roda só no script, com `npx @gltf-transform/cli`.
- Camadas app → ui → scene → domain. O domain não usa React, Three nem lucide. `dev/` só é importado por `app/`. Cada arquivo que não é teste tem no máximo 300 linhas (`architecture.test.js`). Pode dividir `createSiteLayer`, `sitePointer` e `siteLabels`.
- Testes com `node --test` (`npm test`). Os 174 de hoje continuam passando. Um teste existente só muda quando o comportamento muda de propósito, e o relatório diz qual mudou e por quê.
- A interface fica em português, sem exclamação, no padrão visual atual (`log-card`, `log-pop`/`log-menu`, `log-range`, `log-switch`, `log-seg`, `HoldButton` para apagar).
- As caixas dos kanbans continuam azuis (padrão da empresa). Estantes e caixas continuam em código.
- **Dados:**
  - Uma fábrica `version: 2` sem os campos novos carrega igual.
  - Ids: `H-NN` para hangar, `P-NN` para os outros prédios, `S-NN` para as peças de terreno.
  - Limite de 500 peças.
  - Uma fábrica sem nenhum hangar é inválida, tanto ao carregar quanto ao importar.
- **Camadas do terreno:**
  - Alturas: grama −0,02; pavimento e estacionamento 0,00; pista e taxiway 0,01; rua 0,02; marcações +0,005.
  - O terreno recebe sombra e não projeta.
  - A colisão (6 m livres) continua só entre prédios.
- **Medidas e grade:**
  - Ruas de 4 a 30 m de largura (padrão 8), com pontos na grade de 1 m.
  - Retângulos de terreno: no mínimo 4 m. No máximo, a pista vai a 3500 × 60 e os outros a 800 × 800. Grade de 1 m. Giram em passos de 5° (Shift+R) ou de 90° (R).
- **Modelos:**
  - Orçamento de triângulos: prédio 50 mil, aeronave 300 mil, estação ou veículo 20 mil. Passar dele gera só um aviso no console em desenvolvimento.
  - O encaixe falha (e o código desenha no lugar) quando a caixa está vazia, quando há NaN ou quando o fator fica fora de 1e-4…1e4.
- **Repositório e entrega:**
  - Commits só locais no sandbox (nunca push). Subagentes nunca commitam arquivos de `.superpowers/`.
  - Nunca usar `git reset --hard`, `git clean` ou `rm -rf`.
  - A entrega ao Wel é por cópia em CRLF, no fim.
- **Consultas de código:**
  - Usar o Graphify (`repository_id: "WelCharJR/Logistico"`).
  - Ler o arquivo atual quando o índice estiver atrás do HEAD.
- **Fumaça (toda task que mexe na tela):**
  - Servidor: `nohup npx vite --port 5175 --strictPort > /tmp/dev.log 2>&1 &`.
  - Navegador: Python Playwright com `chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])`, viewport 1440×900. Exemplos em `/home/claude/tools/`.
  - Sem `pageerror` e sem erro no console.
  - As capturas ficam fora do repositório.

## Review Focus

1. **Fábrica salva antes desta etapa:**
   - Sem `type`, `model` e `surfaces`: abre igual, com os mesmos hangares e conteúdo.
   - Uma fábrica só com prédios que não são hangar é recusada sem apagar a gravada.
   - Testes na Task 1.
2. **Duplo clique, Enter e Esc com a ferramenta de rua ativa:**
   - O duplo clique termina a rua e não entra no hangar que estiver embaixo.
   - O ponto repetido pelo duplo clique é descartado.
   - Esc cancela só o rascunho e não fecha outras coisas.
   - Ctrl+Z tira o último ponto do rascunho, sem mexer no histórico do pátio.
   - Testes na Task 2 (`roadDraft`) e fumaça na Task 5.
3. **Pista de 3500 m:**
   - "Enquadrar o pátio" mostra tudo, e afastar a câmera alcança a pista inteira.
   - A sombra dos hangares continua nítida: a câmera de sombra cobre só os prédios.
   - O terreno não pisca de longe.
   - Fumaça na Task 3.
4. **Desfazer com terreno:**
   - Criar uma rua e desfazer remove a rua inteira num passo.
   - Desfazer não mexe no conteúdo dos hangares.
   - Se a peça selecionada some, o cartão fecha. Se o prédio ou a peça somem durante o arrasto, o arrasto acaba sem erro.
   - Teste de `restoreSite` na Task 2 e fumaça na Task 5.
5. **Modelo que chega tarde ou falha:**
   - Se, antes de o modelo chegar, o prédio foi apagado, mudou de tamanho ou a camada foi descartada, nada é adicionado, nada vaza e nada dá erro.
   - O GLB corrompido deixa a casca em código e gera um aviso no console.
   - Testes na Task 6, com um carregador falso.

---

### Task 1: Dados — tipos de prédio, peças de terreno, sanitize e backup

**Files:**
- Create: `src/projects/logistica/domain/factory/buildingTypes.js`, `buildingTypes.test.js`, `domain/factory/surfaces.js`, `surfaces.test.js`
- Modify: `domain/factory/ids.js`, `ids.test.js`, `domain/factory/factory.js`, `factory.test.js`, `domain/factory/backup.js`, `backup.test.js`, `app/useLayoutStore.js` (só o texto `droppedNotice`)

(Os caminhos abaixo são relativos a `src/projects/logistica/` quando não começam com `src/`, `scripts/` ou `docs/`.)

**Interfaces:**
- Produces:
  - `BUILDING_TYPES`, com `size = [width, depth, height]` em metros:

    | tipo | label | size |
    |---|---|---|
    | `hangar` | "Hangar" | — |
    | `refeitorio` | "Refeitório" | [40, 30, 7] |
    | `bombeiros` | "Bombeiros" | [30, 20, 8] |
    | `auditorio` | "Auditório" | [36, 28, 12] |
    | `servicos` | "Centro de serviços" | [40, 24, 9] |
    | `escritorio` | "Escritório" | [30, 18, 12] |
    | `predio` | "Prédio" | [24, 16, 8] |

  - `OTHER_LIMITS = { width: [8, 200], depth: [8, 200], height: [3, 40] }`.
  - `isHangar(b) → boolean` e `hangarsOf(factory) → building[]`.
  - `typeOf(raw) → chave`: `undefined` ou `null` → `"hangar"`; um tipo conhecido → ele mesmo; qualquer outro → `"predio"`.
  - `makeBuilding(type, { id, name, x = 0, z = 0, rotation = 0, width?, depth?, height?, model = null }) → { id, type, name, x, z, rotation, width, depth, height, model }`. É só para tipos que não são hangar. As medidas vêm do `size` do tipo e são presas em `OTHER_LIMITS`.
  - `nextBuildingId(buildings, prefix = "H")` (`"P"` para os outros prédios) e `nextSurfaceId(surfaces) → "S-01"…`.
  - `SURFACE_KINDS`, com `size` e `max = [width, depth]`:

    | tipo | label | size | max |
    |---|---|---|---|
    | `road` | "Rua" | — | — |
    | `runway` | "Pista" | [1000, 45] | [3500, 60] |
    | `taxiway` | "Taxiway" | [300, 23] | [800, 800] |
    | `pavement` | "Pavimento" | [60, 40] | [800, 800] |
    | `parking` | "Estacionamento" | [40, 30] | [800, 800] |

    Junto: `SURFACE_MIN = 4`, `ROAD = { min: 4, max: 30, width: 8 }` e `MAX_SURFACES = 500`.
  - `surfacesOf(factory) → []`: devolve `factory.site?.surfaces ?? []`. Todo código novo lê as peças por esta função.
  - `sanitizeSurface(raw) → surface | null`.
    - **Rua:**
      - Os pontos finitos vão para a grade de 1 m, e os repetidos em sequência são tirados.
      - Com menos de 2 pontos, a rua é descartada.
      - `closed` só fica `true` com pelo menos 3 pontos.
      - A largura é presa entre 4 e 30.
    - **Retângulo:**
      - `x`, `z` e `rotation` precisam ser finitos.
      - As medidas são presas entre `SURFACE_MIN` e o `max` do tipo.
  - `sanitizeSurfaces(list) → { surfaces, dropped }`: um id repetido ou ausente ganha o próximo `S-NN` livre, e o que passar de 500 é descartado e contado.
  - `makeFactory(buildings, surfaces = [])` → `site: { ground: "grass", surfaces }`.
  - `sanitizeFactory(raw) → { factory, dropped } | null`.
    - **Prédios:**
      - Hangar: a regra de hoje, mais `model` (string de até 40 caracteres ou `null`).
      - Os outros: passam por `makeBuilding(typeOf(b.type), …)`, que descarta `content`, `gates` e `docks`.
      - Um id repetido ganha o próximo do prefixo certo.
    - **Peças:** passam por `sanitizeSurfaces`.
    - `dropped` soma os prédios e as peças descartados.
    - **Sem nenhum hangar:** devolve `null`.
  - `readBackup` valida os kanbans crus só nos hangares (`typeOf(b.type) === "hangar"`).
  - Novo texto de `droppedNotice(n)`: `` `${n} item(ns) do pátio com dados inválidos foram ignorados.` ``

- [ ] **Step 1: Write the failing tests**

```js
test("fábrica v2 antiga (sem type, model e surfaces) carrega igual", () => { /* demoFactory() sem type/model/site.surfaces → buildings[*].type "hangar", content igual, site.surfaces deepEqual [] */ });
test("tipo desconhecido vira predio, sem content, gates nem docks", () => { /* { type: "garagem", content: {...}, gates: {...} } → type "predio", !("content" in b), !("gates" in b), !("docks" in b) */ });
test("prédio não-hangar tem medidas presas e id P", () => { /* width 1, height 99 → 8 e 40; dois P-01 → P-01 e P-02 */ });
test("fábrica sem hangar é inválida ao carregar e ao importar", () => { /* só P-01 → sanitizeFactory null; readBackup(makeBackup(...)) null */ });
test("backup com prédio sem conteúdo é aceito", () => { /* H-01 + P-01 → 2 prédios */ });
test("rua: pontos na grade, repetidos tirados, closed exige 3 pontos, largura presa", () => { /* [[0.4,0],[0.4,0],[10.6,0]] → [[0,0],[11,0]], closed false; width 50 → 30; 1 ponto → null */ });
test("retângulos: pista até 3500×60, demais até 800×800, mínimo 4", () => {});
test("mais de 500 peças: excesso descartado e contado; id repetido ganha o próximo", () => {});
test("nextBuildingId com prefixo P ignora os H", () => { /* [H-01, P-01] → "P-02" */ });
```

- [ ] **Step 2:** `npm test`. Os testes novos falham.
- [ ] **Step 3:** Implementar as interfaces acima. Nenhum arquivo passa de 300 linhas.
- [ ] **Step 4:** `npm test` passando, com o total maior que 174.
- [ ] **Step 5:** Commit `feat: tipos de prédio e peças de terreno nos dados da fábrica`.

### Task 2: Regras do pátio para prédios novos e terreno

**Files:**
- Create: `domain/factory/siteSurfaces.js`, `siteSurfaces.test.js`, `domain/factory/roadDraft.js`, `roadDraft.test.js`
- Modify: `domain/factory/site.js`, `site.test.js`

**Interfaces:**
- Consumes: tudo da Task 1.
- Produces, em `site.js`:
  - `addBuilding(factory, type = "hangar", { name } = {}) → { factory, id }`.
    - O hangar sai como hoje (`H-NN`, "Hangar N").
    - Os outros saem com `P-NN` e o nome `${label} ${k}`, onde `k` é o menor número ainda não usado com esse label.
    - O lugar vem da mesma espiral, que considera só prédios.
    - `addHangar(f, o)` continua como atalho para `addBuilding(f, "hangar", o)`.
  - `updateBuilding`: num prédio que não é hangar, aceita `{ name, width, depth, height }` presos em `OTHER_LIMITS`. Se colidir, devolve `null`. Ignora `gates` e `docks`.
  - `removeBuilding`: devolve `null` só quando for o último hangar ou quando o id não existir.
  - `restoreSite(snapshot, current)`: os prédios que não são hangar voltam como estavam na foto, e `site.surfaces` vem da foto. Os hangares seguem a regra de hoje.
  - `siteBounds(factory)` inclui os pontos de todas as peças, sem contar a largura da rua. `buildingBounds(factory)` é o antigo `siteBounds`, só com os prédios.
- Produces, em `siteSurfaces.js`:
  - `addSurface(factory, kind, at = { x: 0, z: 0 }) → { factory, id }`: um retângulo com o `size` do tipo, centrado em `at` na grade.
  - `addRoad(factory, { points, closed, width }) → { factory, id } | null`. Passa pelo `sanitizeSurface` e devolve `null` se for recusada.
  - `moveSurface(factory, id, { dx, dz, rotation? }) → factory | null`.
    - Retângulo: soma `dx`/`dz` (que já chegam na grade) e, se vier `rotation`, usa `snapPose`.
    - Rua: desloca todos os pontos e ignora `rotation`.
  - `updateSurface(factory, id, patch) → factory | null`. O patch tem `width`, `depth` ou `closed`. Com `closed: true` e menos de 3 pontos, devolve `null`.
  - `removeSurface(factory, id) → factory | null`.
  - `surfaceAt(factory, { x, z }) → id | null`, nesta ordem:
    - primeiro as ruas: distância à linha central menor que `width / 2 + 2`, contando também o segmento de volta do anel;
    - depois pista e taxiway;
    - por último pavimento e estacionamento.
    - Dentro de cada camada, ganha a peça que vem depois na lista.
- Produces, em `roadDraft.js` (rascunho puro `{ points: [[x, z]], closed, width }`):
  - `emptyDraft() → { points: [], closed: false, width: ROAD.width }`.
  - `draftAdd(d, { x, z })`: põe o ponto na grade de 1 m e ignora um ponto igual ao último.
  - `draftUndo(d)`: tira o último ponto.
  - `draftReady(d) → boolean`: verdadeiro com pelo menos 2 pontos, ou 3 se `closed`.

- [ ] **Step 1: Write the failing tests**

```js
test("addBuilding de refeitório: P-01, 'Refeitório 1', sem colidir", () => { /* demoFactory → id "P-01", name "Refeitório 1"; segundo → "Refeitório 2" */ });
test("só o último hangar não pode ser apagado", () => { /* H-01 + P-01: remove P-01 ok; remove H-01 null */ });
test("updateBuilding num prédio: altura presa e colisão recusada", () => {});
test("restoreSite devolve as peças da foto e não mexe no conteúdo dos hangares", () => { /* foto sem a rua S-01; atual com S-01 e kanban novo → surfaces [], kanban mantido */ });
test("siteBounds inclui a pista; buildingBounds não", () => { /* pista 3500 em x=2000 → siteBounds.maxX ≥ 3750 + margin */ });
test("surfaceAt: prédio não conta, rua vence retângulo, rua fina pega até meia largura + 2 m", () => { /* rua largura 8 sobre pavimento: ponto a 5,9 m da linha → rua; a 6,1 m → pavimento */ });
test("moveSurface desloca a rua inteira e gira só retângulos", () => {});
test("updateSurface recusa anel com 2 pontos", () => {});
test("rascunho: duplo clique não repete ponto; desfazer tira o último; anel pronto com 3", () => {});
```

- [ ] **Step 2:** Os testes falham. **Step 3:** Implementar. **Step 4:** `npm test` passando.
- [ ] **Step 5:** Commit `feat: regras do pátio para prédios novos e terreno`.

### Task 3: Desenho — cascas dos tipos novos, terreno e câmera

**Files:**
- Create:
  - `scene/site/buildOtherShell.js`, `buildOtherShell.test.js`
  - `scene/site/terrainGeometry.js`, `terrainGeometry.test.js`
  - `scene/site/terrainLayer.js`
  - `scene/site/siteShells.js` (as cascas saem de `createSiteLayer`)
  - `dev/siteDatasets.js`
- Modify: `scene/site/createSiteLayer.js`, `createSiteLayer.test.js`, `scene/site/siteStage.js`, `scene/site/useSiteScene.js`, `dev/worstCase.js`

**Interfaces:**
- Consumes: `isHangar`, `surfacesOf`, `SURFACE_KINDS`, `siteBounds`, `buildingBounds`.
- Produces:
  - `buildOtherShell(building) → THREE.Group`, com a mesma forma de retorno de `buildShell`: `userData.buildingId` e `dispose()`.
    - Tem exatamente 1 malha: cores por vértice, `castShadow` e `receiveShadow`.
    - O tamanho é `width × height × depth`, com a laje inclusa.
    - A forma e a cor de cada tipo ficam a critério do construtor, no estilo de `buildShell`. Os 7 tipos são distinguíveis entre si.
  - `TERRAIN_Y = { pavement: 0, parking: 0, runway: 0.01, taxiway: 0.01, road: 0.02, mark: 0.005 }`.
  - `buildTerrainGeometry(surfaces, { selectedId } = {}) → THREE.BufferGeometry`, com os atributos `position`, `normal` e `color`.
    - **Ordem dos triângulos:** pavimento e estacionamento, pista e taxiway, ruas, marcações.
    - **Ruas:** um quadrilátero por segmento e um disco de 12 lados em cada ponto, para as juntas e pontas redondas. O anel inclui o segmento de volta e o miolo fica grama.
    - **Marcações:**
      - rua: tracejado central branco de 3 m por 3 m, com 0,25 m de largura;
      - pista: tracejado central e barras de cabeceira;
      - taxiway: linha central amarela;
      - estacionamento: vagas a cada 2,5 m.
    - **Peça selecionada:** cores puxadas para `COLORS.blue`. Não precisa de malha extra.
    - **Giro:** segue a convenção de `footprint` em `site.js`.
  - `createTerrainLayer(parent) → { mesh, sync(surfaces, selectedId), dispose() }`.
    - O material é `MeshStandardMaterial({ vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })`.
    - A malha tem `renderOrder = -1`, `receiveShadow = true`, `castShadow = false` e `raycast = () => {}`. O gramado passa a ter `renderOrder = -2`.
    - A geometria só é refeita quando as peças ou a seleção mudam.
  - `createSiteLayer(scene, factory, opts)`:
    - Escolhe `buildShell` ou `buildOtherShell` por `isHangar` e sincroniza o terreno.
    - Ganha `surfaceSelected(id)`, chamado por `setSelected` quando o id é de uma peça.
    - Ganha `previewSurface(id, { dx, dz, rotation? } | null)`, que redesenha o terreno com a peça deslocada, para o arrasto.
    - Ganha `buildingBounds()`.
    - O contorno azul (`marks.select`) continua só para prédios.
  - `siteStage.fitBounds(bounds, shadowBounds = bounds)`:
    - A sombra usa `shadowBounds` (só os prédios).
    - Névoa, `camera.far` e `controls.maxRadius` usam `bounds` (com o terreno).
    - `useSiteScene` passa `layer.buildingBounds()`.
  - `?data=factory-terrain` ("Fábrica com terreno"), em `dev/siteDatasets.js`. Parte do `factory10` e acrescenta:
    - P-01…P-06, um de cada tipo novo, numa fileira em z = −90;
    - uma rua aberta de 3 pontos;
    - um anel de 8 pontos com raio de cerca de 20 m (rotatória);
    - uma pista de 3500 × 45 em z = 260;
    - uma taxiway, um pavimento e um estacionamento.
  - `worstCase.js` só repassa esse conjunto.

- [ ] **Step 1: Write the failing tests**

```js
test("casca de cada tipo novo: 1 malha, tamanho do prédio, cores diferentes entre tipos", () => {});
test("terreno: camadas na ordem dos triângulos (pavimento < pista < rua < marcação)", () => { /* pelo y médio dos triângulos em sequência */ });
test("anel fechado desenha o segmento de volta; rua aberta não", () => {});
test("sem peças: geometria vazia, sem erro", () => {});
test("createSiteLayer: prédio não-hangar usa a casca nova; terreno é uma malha só", () => { /* conta malhas com receiveShadow e sem castShadow sob root === 1 (além do gramado) */ });
```

- [ ] **Step 2:** Os testes falham. **Step 3:** Implementar. **Step 4:** `npm test` e `npx vite build` passando. `createSiteLayer.js` e `useSiteScene.js` ficam com até 300 linhas.
- [ ] **Step 5: Medir.**
  - `?data=factory`: anotar `__site.stats().calls`. Esperado: 94.
  - `?data=factory-terrain`, com a câmera de abertura: **`calls ≤ 114`**.
  - Anotar os dois números no relatório.
- [ ] **Step 6: Fumaça.** Em `?data=factory-terrain`:
  - Os 6 tipos se distinguem na captura.
  - Pista, rua e anel aparecem sem piscar, com zoom no máximo e no mínimo.
  - A sombra dos hangares continua nítida, comparando com a captura de `?data=factory`.
  - "Enquadrar o pátio" mostra a pista inteira.
  - Entrando num hangar com uma rua passando por baixo, o piso interno fica limpo.
- [ ] **Step 7:** Commit `feat: cascas dos tipos novos e terreno no pátio`.

### Task 4: Prédios sem conteúdo em todo o app (varredura e cartão)

**Files:**
- Create: `ui/site/BuildingCard.jsx`
- Modify:
  - `domain/search/searchFactory.js`, `searchFactory.test.js`, `domain/stock/inventoryGroups.test.js`
  - `app/useLayoutStore.js`, `app/useHangarTransition.js`, `app/SiteScreen.jsx`
  - `scene/site/sitePointer.js` (duplo clique)
  - `ui/shell/TopBar.jsx` (contagem)

**Interfaces:**
- Consumes: `isHangar`, `hangarsOf`, `OTHER_LIMITS`, `BUILDING_TYPES`.
- Produces:
  - `parseHangarParam` só encontra hangares. `?hangar=P-01` mostra o aviso "Hangar P-01 não encontrado." que já existe.
  - `useLayoutStore`:
    - O `activeId` inicial, o reserva de `commitSite` e o de `replaceFactory` são o primeiro hangar.
    - `openHangar(id)` ignora quem não é hangar.
    - O modo inicial é `"site"` quando há mais de um prédio de qualquer tipo.
  - `useHangarTransition`: `enter`, `visit` e `hop` não fazem nada com quem não é hangar e devolvem `false`.
  - `sitePointer`: o duplo clique num prédio que não é hangar só seleciona. Dentro do hangar, o duplo clique numa casca dessas não faz nada (garantido por `hop`).
  - Busca e gaveta ignoram os prédios sem `content`. Isso já funciona por `content?.kanbans`; aqui entram só os testes.
  - `BuildingCard({ building, onUpdate, onRotate, onRemove, onClose })`:
    - Sobretítulo com o tipo e o código (`log-code`) e o nome editável.
    - Barras para largura, profundidade e altura, presas em `OTHER_LIMITS` com passo de 1 m.
    - Botão "Girar 90°" (`onRotate(90)`) e "Apagar" com `HoldButton`, sempre visível.
    - Sem "Entrar".
  - `SiteScreen`:
    - Escolhe entre `HangarCard` e `BuildingCard`.
    - A lista passa a se chamar "Prédios da fábrica" e cada linha mostra o tipo.
    - `canRemove` do hangar passa a ser `hangarsOf(factory).length > 1`.
    - A ajuda do prédio que não é hangar fica sem "duplo clique entra".
  - `TopBar`: "Fábrica · N hangares" conta só os hangares.

- [ ] **Step 1: Write the failing tests**

```js
test("parseHangarParam não abre prédio que não é hangar", () => { /* "?hangar=p-01" → null */ });
test("busca e gaveta ignoram prédio sem conteúdo", () => { /* fábrica H-01 + P-01: searchFactory e groupInventory sem erro e sem P-01 */ });
```

- [ ] **Step 2:** Os testes falham. **Step 3:** Implementar. **Step 4:** `npm test` e `npx vite build` passando.
- [ ] **Step 5: Fumaça.** Em `?data=factory-terrain`:
  - Clicar em P-01 abre o `BuildingCard`. Mudar a altura muda a casca. Girar funciona, e apagar some com o prédio.
  - Ctrl+Z traz o prédio de volta.
  - Duplo clique em P-02 não entra.
  - De dentro de H-01, duplo clique na casca de P-01 não faz nada.
  - `?hangar=P-01` mostra o aviso.
  - Não dá para apagar o último hangar: numa fábrica com só um hangar e prédios, o hangar não tem "Apagar".
- [ ] **Step 6:** Commit `feat: prédios sem conteúdo tratados em todo o app`.

### Task 5: Edição do terreno no pátio (menus, cartão, arrasto e ferramenta de rua)

**Files:**
- Create:
  - `ui/site/SiteAddMenus.jsx`, `ui/site/SurfaceCard.jsx`, `ui/site/RoadToolPanel.jsx`
  - `app/useRoadTool.js`
  - `scene/site/roadDraftMarks.js`, `scene/site/surfacePointer.js` (para `sitePointer.js` caber no teto)
- Modify: `ui/shell/TopBar.jsx`, `app/SiteScreen.jsx`, `app/useSiteActions.js`, `scene/site/sitePointer.js`, `scene/site/useSiteScene.js`, `scene/site/createSiteLayer.js`, `styles/15-site.css`

**Interfaces:**
- Consumes: `addBuilding`, `addSurface`, `addRoad`, `moveSurface`, `updateSurface`, `removeSurface`, `surfaceAt`, `roadDraft` (Task 2); `previewSurface` e `surfaceSelected` (Task 3).
- Produces:
  - `SiteAddMenus({ onAddBuilding(type), onAddSurface(kind), onStartRoad() })`. Substitui o "+ Hangar" da barra no modo pátio. São dois botões com menu (`log-pop log-menu`, fecha com Esc ou clique fora, como o `useDismiss` do `TopBar`):
    - **"+ Prédio":** Hangar e os 6 tipos.
    - **"+ Terreno":** Rua (liga a ferramenta), Pista, Taxiway, Pavimento e Estacionamento.
  - `useSiteActions` ganha:
    - `addBuilding(type)`;
    - `addSurface(kind, at)`, com `at` = alvo atual da câmera (`flyRef.current.view()`);
    - `addRoad(draft)`;
    - `moveSurface(id, delta)`, `rotateSurface(id, deg, free)`, `updateSurface(id, patch)` e `removeSurface(id)`.

    Avisos:
    - "Pista criada no pátio. Arraste para posicionar." (o nome muda pelo tipo);
    - "Rua criada (Ctrl+Z desfaz).";
    - "A rua precisa de pelo menos 2 pontos.";
    - "O anel precisa de pelo menos 3 pontos.";
    - "S-03 apagado (Ctrl+Z desfaz).".
  - `useRoadTool({ onFinish(draft) }) → { active, draft, start(), add(pt), undo(), finish(), cancel(), setWidth(w), setClosed(b) }`.
    - Enquanto o modo está ativo, `keydown` na janela, ignorando quem está digitando, trata três teclas:
      - Enter: `finish`;
      - Esc: `cancel`, com `stopPropagation` para não fechar outras coisas;
      - Ctrl+Z: `undo`, e o desfazer do pátio não roda.
    - `finish` com um rascunho que não está pronto mostra o aviso e continua no modo.
    - A rua inteira é um passo do histórico.
  - `attachSitePointer(..., { getTool, ... })`, com os setters novos `onRoadPoint(pt)`, `onRoadFinish()`, `onMoveSurface(id, delta)` e `onRotateSurface(id, deg, free)`:
    - **Com `getTool() === "road"`:** o clique acrescenta um ponto (sem selecionar) e o duplo clique termina (sem entrar). Mexer o mouse atualiza o trecho fantasma. Arrastar o gramado continua girando a câmera.
    - **Sem ferramenta:** o clique procura primeiro uma casca e depois `surfaceAt`.
      - Arrastar uma peça usa `previewSurface` com o deslocamento na grade. Ao soltar, chama `onMoveSurface`.
      - Peça não colide: não há fantasma vermelho.
      - R e Shift+R giram um retângulo selecionado. Numa rua não fazem nada.
  - `createRoadDraftMarks(parent) → { set({ points, hover, width, closed } | null), dispose() }`: faixa translúcida azul com a largura da rua e os pontos marcados. Não pega clique.
  - `RoadToolPanel({ draft, onWidth, onClosed, onFinish, onCancel })`, no lugar do cartão enquanto o modo estiver ativo:
    - "Nova rua · N pontos";
    - barra de largura de 4 a 30 m;
    - interruptor "Fechar em anel";
    - "Concluir" e "Cancelar".

    A ajuda da tela fica: "Clique para pôr pontos · duplo clique ou Enter conclui · Esc cancela".
  - `SurfaceCard({ surface, onUpdate, onRotate, onRemove, onClose })`:
    - Sobretítulo com o tipo e o código.
    - **Rua:** largura (4–30), "Fechar em anel" (desabilitado com menos de 3 pontos) e Apagar.
    - **Retângulo:** largura e profundidade (4 até o `max` do tipo, passo 1), "Girar 90°" e Apagar.
    - Terreno não tem nome nem rótulo.
  - Arrastar os pontos da rua fica fora desta etapa (é opcional pelo spec).

- [ ] **Step 1:** Implementar, porque a lógica pura já foi testada nas Tasks 2 e 3.
- [ ] **Step 2:** `npm test` e `npx vite build` passando. Todo arquivo tem até 300 linhas.
- [ ] **Step 3: Fumaça** (fábrica de demonstração, sem `?data=`, com o `localStorage` limpo):
  - (a) "+ Prédio › Bombeiros" cria P-01 num lugar livre, e o cartão abre.
  - (b) "+ Terreno › Pista" aparece no centro da vista. Arrastar move na grade, R gira 90° e Shift+R gira 5°.
  - (c) "+ Terreno › Rua":
    - 4 cliques e um duplo clique criam a rua com 5 pontos, sem o ponto repetido, e não entram no hangar que estiver embaixo.
    - Um único Ctrl+Z apaga a rua inteira.
  - (d) Rua em anel com 3 pontos, finalizada com Enter.
  - (e) Esc no meio do rascunho cancela sem fechar o cartão nem a busca.
  - (f) Ctrl+Z no rascunho tira o último ponto.
  - (g) Clicar numa rua que passa sob um hangar seleciona o hangar. Clicar na rua fora dele seleciona a rua.
  - (h) Recarregar a página mantém tudo (gravação). Exportar e importar o backup também mantém.
- [ ] **Step 4:** Commit `feat: edição de prédios e terreno no pátio`.

### Task 6: Catálogo, encaixe, carregador, modelos de teste e script de otimização

**Files:**
- Create:
  - `domain/models/fitModel.js`, `fitModel.test.js`
  - `scene/models/catalog.js`, `scene/models/loadModel.js`
  - `scripts/glb.mjs`, `scripts/glb.test.mjs`, `scripts/make-test-models.mjs`, `scripts/optimize-model.mjs`, `scripts/optimize-model.test.mjs`
- Modify:
  - `scene/site/siteShells.js` (troca pelo modelo), `scene/site/createSiteLayer.js`, `createSiteLayer.test.js`
  - `dev/siteDatasets.js`, `dev/worstCase.js`
  - `vite.config.js`, `.gitignore`

**Interfaces:**
- Produces:
  - `fitModel(box, target, rotationYDeg = 0) → { scale, rotationY, position: [x, y, z] } | null`.
    - **Entrada:** `box = { min: [x, y, z], max: [x, y, z] }` (a caixa do GLB) e `target = { length, width, height }` em metros. `rotationY` sai em radianos.
    - **Cálculo:**
      1. Gira os 8 cantos da caixa em torno de y, pela convenção de `site.js`.
      2. `scale = min(length / sx, width / sz, height / sy)`. Um eixo com tamanho 0 fica fora do mínimo.
      3. `position = [−c'x·s, −minY·s, −c'z·s]`, onde `c'` é o centro girado. A ordem é a do Three: escala, giro, translação.
    - **Falha** (devolve `null`): caixa vazia (`min > max`), NaN, ou `scale` fora de [1e-4, 1e4].
    - O comprimento vai para `building.width` e a largura para `building.depth`.
  - `TRIANGLE_BUDGET = { building: 50000, aircraft: 300000, unit: 20000 }` e `overBudget(category, triangles) → boolean`.
  - `MODEL_CATALOG`: chave → `{ url: null, size: [comprimento, largura, altura], rotationY: 0, category }`.

    | chaves | category | size |
    |---|---|---|
    | `hangar` | building | [60, 44, 10] |
    | os 6 tipos novos | building | o `size` de `BUILDING_TYPES` |
    | `kc390` | aircraft | [35, 35, 12] |
    | `tucano` | aircraft | [11.4, 11.1, 3.9] |
    | `station-fuselage`, `station-wing`, `station-tail`, `station-final`, `station-jigs` | unit | a critério |
    | `forklift` | unit | [3.5, 1.2, 2.2] |
    | `truck` | unit | [16, 2.6, 4] |
    | `pallet` | unit | [1.2, 1, 0.15] |
    | `worker` | unit | [0.5, 0.5, 1.75] |

    Só com `import.meta.env?.DEV`, entram também `_test-gigante-torto` e `_test-quebrado`, com `url = import.meta.env.BASE_URL + "models/_test/<nome>.glb"`.
  - `entryFor(building) → entrada com key | null`: usa `building.model` se a chave existir e, se não, `building.type`. Devolve `null` quando `url` é `null`.
  - **`loadModel.js`:**
    - `loadTemplate(url) → Promise<THREE.Object3D | null>`.
      - Usa `GLTFLoader` com `setMeshoptDecoder(MeshoptDecoder)`.
      - Guarda em cache por url, guardando também a falha.
      - Na falha, só `console.warn("Modelo não carregou, usando o desenho em código:", url)`.
      - Em desenvolvimento, conta os triângulos e chama `console.warn` quando `overBudget` for verdadeiro.
    - `cachedTemplate(url) → Object3D | null | undefined`: síncrono, para refazer a casca sem um quadro em código.
    - `placeModel(template, entry, target) → THREE.Group | null`: um clone que compartilha geometria e materiais, com `fitModel` aplicado. A caixa vem de `Box3.setFromObject(template)`.
    - `clearModelCache()`: é o único lugar que descarta a geometria dos modelos.
  - `createSiteLayer(scene, factory, { models = defaultModels } = {})`. `models` é `{ entryFor, load, cached, place }`; os testes injetam um carregador falso.
    - **Modelo chega:** se a casca ainda é a mesma e a camada não foi descartada, os filhos em código são escondidos e o modelo entra no mesmo grupo.
    - **Modelo chega tarde:** se a casca foi refeita, apagada ou descartada, nada acontece.
    - **Telhado:** `setRoofOpacity(id, a < 1)` num prédio com modelo volta para a casca em código durante o voo, e `a = 1` volta ao modelo.
    - **Descarte:** o `dispose` da casca nunca descarta a geometria do modelo.
    - **Interior:** nada muda nesta etapa. O catálogo só lista os tipos do interior.
  - `scripts/glb.mjs`: `boxGlb({ size, translation, rotationYDeg, scale }) → Buffer`. Gera um glTF 2.0 binário mínimo: 24 vértices com posição e normal, índices e um nó com TRS.
  - `scripts/make-test-models.mjs` grava em `public/models/_test/`:
    - `gigante-torto.glb`: uma caixa de 30 × 10 × 20 com o nó em escala 100, girado 37° e transladado para [800, 120, −300];
    - `quebrado.glb`: os primeiros 60% dos bytes de um GLB válido.
  - `scripts/optimize-model.mjs entrada.glb saida.glb`:
    - Exporta `optimizeArgs(input, output) → string[]`, que devolve `["@gltf-transform/cli", "optimize", input, output, "--compress", "meshopt", "--texture-compress", "webp", "--texture-size", "1024"]`.
    - Quando rodado direto, chama `npx` com esses argumentos.
    - Se faltar argumento: `Uso: node scripts/optimize-model.mjs entrada.glb saida.glb` e código de saída 1.
    - Sem rede, mostra o erro do npx e sai com código 1, sem quebrar nada.
  - **Build e git:**
    - `.gitignore` ganha `public/models/_test/`.
    - `vite.config.js` ganha um plugin próprio, `apply: "build"`, que no `closeBundle` remove só `dist/models/_test` com `fs.rmSync(..., { recursive: true, force: true })`.
  - `?data=factory-models` ("Fábrica com modelos de teste"):
    - H-01 sem modelo;
    - H-02 com `model: "_test-gigante-torto"`;
    - P-01 (refeitório) com `"_test-gigante-torto"`;
    - P-02 (escritório) com `"_test-quebrado"`.

    Se `public/models/_test/` não existir (HEAD com 404), dá `console.warn` com "rode node scripts/make-test-models.mjs".

- [ ] **Step 1: Write the failing tests**

```js
test("modelo gigante encolhe para caber, sem deformar", () => { /* box [0,0,0]-[6000,1000,4400], target {60,44,10} → scale 0.01, position ≈ [-30, 0, -22] */ });
test("modelo fora do centro e abaixo do chão é centralizado e assentado", () => { /* [100,-5,50]-[110,5,54], target {10,4,10} → scale 1, position ≈ [-105, 5, -52] */ });
test("rotationY 90 troca comprimento e largura", () => { /* box x=4 z=10, target {10,4,10}, 90 → scale 1 */ });
test("caixa vazia, NaN e fator fora de 1e-4…1e4 falham", () => {});
test("overBudget por categoria", () => { /* building 50001 → true; unit 20000 → false */ });
test("createSiteLayer: modelo troca a casca; falha mantém o código; chegada tardia é ignorada", () => { /* carregador falso com promessas controladas; apagar o prédio antes de resolver → nenhum filho novo */ });
test("roof fade num prédio com modelo volta à casca em código", () => {});
test("boxGlb gera GLB válido (magic, versão 2, tamanho, accessor min/max)", () => {});
test("optimizeArgs usa meshopt e webp", () => {});
```

- [ ] **Step 2:** Os testes falham. **Step 3:** Implementar. **Step 4:** `npm test` e `npx vite build` passando. Depois de `node scripts/make-test-models.mjs && npx vite build`, `test ! -e dist/models/_test` precisa dar certo.
- [ ] **Step 5: Fumaça.** Rodar `node scripts/make-test-models.mjs` e abrir `?data=factory-models`:
  - H-02 e P-01 mostram a caixa encaixada nas medidas do prédio: no chão, centrada e do tamanho certo. Confirmar pela captura e por `Box3` via `__site.layer.shellOf("P-01")`.
  - P-02 continua em código, com um aviso no console e nenhum `pageerror`.
  - Mudar a largura de P-01 reencaixa o modelo, sem um quadro em código.
  - Entrar em H-02: durante o voo aparece o telhado em código esmaecendo; voltando, aparece o modelo.
  - Sem os arquivos, aparece o aviso "rode node scripts/make-test-models.mjs".
  - Anotar se `npx @gltf-transform/cli` rodou neste ambiente.
- [ ] **Step 6:** Commit `feat: catálogo e carregador de modelos 3D com encaixe`.

### Task 7: Revisão final, medições e entrega

- [ ] **Step 1:** `npm test` e `npx vite build`. Repetir as fumaças das Tasks 3 a 6 e a medida da Task 3: `calls ≤ 114` em `?data=factory-terrain`.
- [ ] **Step 2: Regressão da entrega 3:**
  - Em `?data=factory-many`, entrar e sair do H-01 com o maior quadro abaixo de 50 ms.
  - Repetir 10 idas e voltas: no máximo 2 contextos WebGL.
  - Busca "NAS1097" no pátio.
  - As caixas dos kanbans continuam azuis.
- [ ] **Step 3: Entrega.**
  - Copiar para a pasta do Wel, em CRLF, os arquivos alterados e criados desde `origin/main` (`git diff --name-only --no-renames --diff-filter=AM origin/main`), sem `.superpowers/` e sem `public/models/_test/`. Conferir que nada foi apagado.
  - Commit sugerido para o Wel: `feat: catálogo de modelos, novos prédios e terreno (entrega 4, etapa 1)`.
