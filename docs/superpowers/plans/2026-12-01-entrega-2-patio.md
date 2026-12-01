# Entrega 2 — Pátio com hangares editáveis: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uma tela "Fábrica": um pátio 3D com vários hangares que se criam, movem, giram, redimensionam, renomeiam, configuram (portões e docas) e apagam, e um botão "Entrar" que abre o hangar escolhido na tela de hoje.

**Architecture:**
- **Regras do pátio (`domain/factory/site.js`):** são puras, com colisão por retângulos orientados, encaixe na grade e limites do terreno.
- **Cena do pátio (`scene/site/`):** é montada como uma **camada** (`createSiteLayer(scene, …)`) que pode entrar em qualquer `THREE.Scene`. Nesta entrega ela tem o próprio palco (`useSiteScene`); na entrega 3 a mesma camada entra no mundo do hangar.
- **Casca de cada hangar:** reaproveita o `buildHall` com uma opção de casca (sem marcações nem corte de paredes), ganha telhado e é fundida por material em poucas peças.
- **App:** passa a ter dois modos, `site` e `hangar`. O `App.jsx` vira o roteador, e o JSX de hoje vai para `app/HangarScreen.jsx`.

**Tech Stack:** React 18, Vite 5, Three.js 0.187 (`BufferGeometryUtils.mergeGeometries` de `three/addons`), node:test.

**Spec:** `docs/superpowers/specs/2026-12-01-fabrica-multi-hangar-design.md` (seções "Pátio", "Hangar (casca e interior)", "Demonstração, dados de teste e celular", "Metas de desempenho" e a linha 2 da tabela "Entregas").

## Global Constraints

- Hangares encaixam numa grade de 1 m e giram de 90 em 90 graus; com Shift, giro livre (passo de 5°).
- Hangares não se sobrepõem. **Folga mínima de 6 m** entre eles (decisão do controlador; o spec deixa o valor com quem constrói).
- O terreno cresce para caber todos os prédios, com **margem de 40 m** (decisão do controlador).
- O tamanho de um hangar segue `HALL_LIMITS` e nunca fica abaixo de `minHallFor(conteúdo)`.
- Portões por ponta (`gates: { start, end }`, booleanos) e docas de 0 a 2 na parede do fundo. Hangar sem portão usa a porta de pessoal.
- Códigos `H-01`, `H-02`… na etiqueta amarela (`.log-code`), mais um nome livre. Sempre fica pelo menos um prédio.
- Desfazer e refazer: um histórico do pátio (criar, mover, girar, redimensionar, configurar, renomear, apagar) e um histórico por hangar (o de hoje, separado por `id`).
- Pátio só com gramado e uma laje sob cada hangar. Sai a rua com o caminhão passando (o caminhão da doca fica).
- **Desempenho: pátio com 10 hangares em até 300 chamadas de desenho e até 500 mil triângulos.** Medido em `window.__site.stats()`, só em desenvolvimento.
- Todo campo novo de prédio ou do pátio entra em `sanitizeFactory` na mesma mudança; senão, ele é apagado ao carregar.
- Sem dependências novas. As camadas e o teto de 300 linhas valem (`architecture.test.js`). A interface fica em português, sem exclamação, no padrão visual atual.
- Commits só locais no sandbox. A entrega ao Wel é feita por cópia em CRLF no fim.

## Review Focus

1. **Prédio com defeito no armazenamento:** a fábrica abre sem ele, os outros continuam e aparece um aviso. Antes, a fábrica inteira era descartada — teste na Task 1.
2. **Dois prédios com o mesmo `id`** (backup editado à mão): o segundo é renomeado para o próximo código livre, e nenhum conteúdo se perde — teste na Task 1.
3. **Mover ou girar um hangar até colidir:** ele fica vermelho e volta para a última posição válida ao soltar, como o kanban de hoje — teste na Task 2 e fumaça na Task 6.
4. **Diminuir um hangar abaixo do que está montado dentro dele:** a barra para no mínimo e mostra o motivo — teste na Task 2.
5. **Apagar o hangar que estava aberto, ou o último hangar:** o último não pode ser apagado; ao apagar outro, a tela continua no pátio, sem erro — teste na Task 2 e fumaça na Task 6.

---

### Task 1: Validação da fábrica mais robusta (pendências da entrega 1)

**Files:**
- Modify: `domain/factory/factory.js`, `factory.test.js`, `app/factoryStorage.js`, `app/factoryStorage.test.js`, `app/useLayoutStore.js`, `domain/search/searchMemory.js`, `searchMemory.test.js`
- Create: `domain/factory/ids.js`, `ids.test.js`

**Interfaces:**
- Produces:
  - `nextBuildingId(buildings) → "H-NN"`: o menor número livre, com dois dígitos (H-01…H-99; a partir daí, H-100).
  - `sanitizeFactory(raw) → { factory, dropped: number } | null`. Devolve `null` só se `version !== 2` ou se nenhum prédio sobrar. Prédios inválidos são descartados e contados. `id` repetido é trocado por `nextBuildingId`. `gates.start`/`gates.end` viram booleanos (o padrão é `true`). `docks` é inteiro de 0 a 2 (o padrão é 2).
  - `loadFactory(storage) → { factory, source, dropped }`. Se `dropped > 0`, o `useLayoutStore` mostra o aviso "N prédio(s) com dados inválidos foram ignorados." (uma vez).
  - `searchMemory.js`: `loadMemory`/`saveMemory` não lançam erro com o armazenamento bloqueado. O acesso a `globalThis.localStorage` vai para dentro do `try`.

- [ ] **Step 1: Write the failing tests**

```js
test("nextBuildingId usa o menor número livre", () => {
  assert.equal(nextBuildingId([]), "H-01");
  assert.equal(nextBuildingId([{ id: "H-01" }, { id: "H-03" }]), "H-02");
});
test("prédio inválido é descartado e contado; os outros ficam", () => {
  const r = sanitizeFactory({ version: 2, buildings: [good("H-01"), { id: "H-02" }] });
  assert.deepEqual([r.factory.buildings.length, r.dropped], [1, 1]);
});
test("id repetido é renomeado sem perder conteúdo", () => {
  const r = sanitizeFactory({ version: 2, buildings: [good("H-01"), good("H-01", 1)] });
  assert.deepEqual(r.factory.buildings.map((b) => b.id), ["H-01", "H-02"]);
  assert.equal(r.factory.buildings[1].content.kanbans.length, 1);
});
test("portões e docas são normalizados", () => { /* gates {start:"x"} → true; docks 7 → 2; docks -1 → 0; docks 1.6 → 2 (arredonda) */ });
test("sanitizeFactory é idempotente em JSON", () => { /* f2 = sanitizeFactory(JSON(f1)).factory deepEqual f1 */ });
test("memória de busca com armazenamento bloqueado não lança erro", () => { /* globalThis.localStorage com getter que lança: loadMemory() devolve vazio; saveMemory não lança */ });
```

- [ ] **Step 2:** os testes falham.
- [ ] **Step 3:** implementar. Ajustar quem usa `sanitizeFactory` (`readBackup`, `loadFactory`) para o novo retorno `{ factory, dropped }`.
- [ ] **Step 4:** `npm test` passando.
- [ ] **Step 5: Browser:** com `window.localStorage` bloqueado (getter que lança), o hangar aparece sem `pageerror`.
- [ ] **Step 6:** Commit `fix: validação da fábrica e armazenamento bloqueado`.

### Task 2: Regras do pátio (puro)

**Files:**
- Create: `domain/factory/site.js`, `site.test.js`

**Interfaces:**
- Consumes: `nextBuildingId`, `makeHangar`, `withLayout`, `layoutOf` (`domain/factory/`); `sanitizeHall`, `minHallFor`, `HALL_LIMITS` (`domain/hangar/hallSize.js`); `initialLayout`/`emptySlots` não são necessários.
- Produces:
  - `SITE = { grid: 1, clearance: 6, margin: 40, freeStepDeg: 5 }`
  - `footprint(building) → [[x,z]×4]`: os cantos do retângulo girado.
  - `overlaps(a, b, clearance = SITE.clearance) → boolean`: teste de eixos separadores, com o retângulo de `a` aumentado em `clearance/2` de cada lado.
  - `snapPose({ x, z, rotation }, { free = false } = {}) → { x, z, rotation }`: grade de 1 m; rotação normalizada para 0–359, em múltiplos de 90 (ou de 5 com `free`).
  - `canPlace(factory, id, pose) → boolean`
  - `moveBuilding(factory, id, pose) → factory | null`: `null` se colidir.
  - `addHangar(factory, { name } = {}) → { factory, id }`: hangar vazio 60×44, com o próximo código, nome padrão "Hangar N", na primeira posição livre de uma espiral de passo 10 m a partir de (0,0).
  - `updateBuilding(factory, id, patch) → factory | null`: aceita `name`, `width`, `depth`, `gates`, `docks`. O tamanho passa por `sanitizeHall` e fica no mínimo `minHallFor(layoutOf(b))`. Devolve `null` se o novo tamanho colidir.
  - `removeBuilding(factory, id) → factory | null`: `null` se for o último.
  - `siteBounds(factory) → { minX, maxX, minZ, maxZ }`: a caixa de todos os `footprint` mais `SITE.margin`.

- [ ] **Step 1: Write the failing tests**

```js
test("dois hangares encostados colidem; a 6 m não", () => { /* a em (0,0) 60×44; b em (60,0) → true; b em (66,0) → false; b em (65,0) → true */ });
test("girar 90° troca largura por profundidade no footprint", () => {});
test("snapPose: grade e 90°; free usa 5°", () => { /* {x:1.4,z:-2.6,rotation:100} → {1,-3,90}; free → rotation 100 */ });
test("moveBuilding recusa colisão e não muda a fábrica", () => {});
test("addHangar escolhe código e lugar livres", () => { /* fábrica com H-01 em (0,0) → id "H-02", sem colisão, nome "Hangar 2" */ });
test("updateBuilding não deixa menor que o conteúdo", () => { /* hangar com kanban em x=29 → width pedido 40 vira o mínimo de minHallFor */ });
test("removeBuilding recusa o último", () => {});
test("siteBounds cobre todos com margem de 40 m", () => {});
```

- [ ] **Step 2:** os testes falham. **Step 3:** implementar. **Step 4:** `npm test` passando. **Step 5:** Commit `feat: regras do pátio (colisão, encaixe, criar, mover, apagar)`.

### Task 3: Portões e docas configuráveis no galpão

**Files:**
- Modify: `domain/hangar/hallSize.js`, `hallSize.test.js`, `scene/hangar/buildHall.js`, `scene/hangar/buildProps.js`, `scene/hangar/createStage.js`

**Interfaces:**
- Produces:
  - `hallBounds(hall, { gates = { start: true, end: true }, docks = 2 } = {})`: inclui `gates` e devolve `docks` com 0, 1 ou 2 posições. Com 1 doca, ela fica do lado direito (`half - 8`).
  - `buildHall(scene, structureLayer, bounds, { shell = false } = {})`:
    - monta portão só nas pontas com `gates.start` (esquerda, `minX`) ou `gates.end` (direita, `maxX`);
    - monta docas conforme `bounds.docks`;
    - com `shell: true`, não monta piso, marcações nem corte, e devolve `{ update() {} }`.
  - `buildProps`: sem a rua e o caminhão passando. O caminhão da doca só aparece se houver doca à direita; os paletes, só se houver doca à esquerda.
  - `createStage` lê `gates`/`docks` do layout (`layout.gates`, `layout.docks`, que `layoutOf` passa a incluir).

- [ ] **Step 1: Write the failing tests** (`hallSize.test.js`): `hallBounds(h, { docks: 0 }).docks` → `[]`; `{ docks: 1 }` → `[half - 8]`; `gates` repassado.
- [ ] **Step 2:** falham. **Step 3:** implementar; `layoutOf` inclui `gates`/`docks` (e o teste de ida e volta da Task 2 da entrega 1 continua passando).
- [ ] **Step 4:** `npm test` passando. **Browser:** o hangar padrão continua igual (2 portões e 2 docas) e não há rua atrás.
- [ ] **Step 5:** Commit `feat: portões e docas configuráveis por hangar`.

### Task 4: Casca do hangar para o pátio

**Files:**
- Create: `scene/site/buildShell.js`, `scene/site/buildShell.test.js`

**Interfaces:**
- Consumes: `buildHall(…, { shell: true })`, `hallBounds` (Task 3).
- Produces: `buildShell(building) → THREE.Group`.
  - Tem paredes, portões, docas, porta de pessoal, letreiro e **telhado** (laje fina cinza-claro com uma faixa azul na borda).
  - A laje de concreto do piso sai 1,2 m para fora de cada lado.
  - As geometrias são fundidas por material.
  - Fica posicionada em `(x, 0, z)` e girada em `rotation`.
  - `userData = { buildingId }`.
  - `dispose()` libera tudo.

- [ ] **Step 1: Write the failing test**

```js
test("casca de um hangar tem no máximo 12 meshes e 50 mil triângulos", () => {
  const g = buildShell(makeHangar(initialLayout));
  let meshes = 0, tris = 0;
  g.traverse((o) => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  assert.ok(meshes <= 12, meshes);
  assert.ok(tris <= 50_000, tris);
});
test("posição e giro vêm do prédio", () => { /* x 30, z -10, rotation 90 → g.position (30,0,-10), g.rotation.y ≈ π/2 */ });
```

- [ ] **Step 2:** falha. **Step 3:** implementar. Texturas de texto (letreiro e placas) ficam como meshes próprios, dentro da conta de 12. **Step 4:** passa. **Step 5:** Commit `feat: casca do hangar para o pátio`.

### Task 5: Cena do pátio

**Files:**
- Create: `scene/site/createSiteLayer.js`, `scene/site/siteLabels.js`, `scene/site/useSiteScene.js`, `scene/site/sitePointer.js`

**Interfaces:**
- Consumes: `buildShell` (Task 4); `siteBounds`, `snapPose`, `canPlace` (Task 2); `stockAlertsCached`, `alertBadge` (`domain/stock`); `createCameraRig` e `orbitMomentum` (reuso das partes de câmera, se servirem; senão um rig simples com o mesmo giro e zoom).
- Produces:
  - `createSiteLayer(scene, factory) → { sync(factory), shellOf(id), setSelected(id), setGhost(id, pose, valid), dispose() }`.
    - O gramado cobre `siteBounds`.
    - `sync` só recria as cascas cujo prédio mudou: tamanho, portões, docas ou nome. Mover ou girar só reposiciona.
  - `siteLabels`: selo flutuante por hangar com código, nome e alertas (`alertBadge` do conteúdo). É um sprite por hangar, que se esconde de longe (mais de 250 m).
  - `useSiteScene({ canvas, factory, selectedId, refs, setters })`:
    - Monta o próprio palco: renderizador, luzes, sombra cobrindo `siteBounds` e câmera enquadrando o pátio.
    - Clique numa casca seleciona; clique no gramado tira a seleção.
    - Arrastar move, com fantasma verde ou vermelho e volta para a última posição válida.
    - R gira 90° (Shift+R, 5°). Duplo clique chama `onEnter(id)`.
    - Em desenvolvimento, `window.__site = { renderer, scene, camera, stats() }`, onde `stats()` devolve `{ calls, triangles }` do último quadro.

- [ ] **Step 1:** implementar. Pode haver um teste de unidade de `siteLabels` para o texto do selo (`"H-02 · Montagem Super Tucano · 3 alertas"`).
- [ ] **Step 2:** `npm test` e `npx vite build` passando. As camadas valem: `scene/site` não importa `ui` nem `app`.
- [ ] **Step 3:** Commit `feat: cena do pátio`.

### Task 6: Tela do pátio, modo do app e históricos

**Files:**
- Create: `app/HangarScreen.jsx` (o JSX e o uso de `useHangarScene` que hoje estão em `App.jsx`), `app/SiteScreen.jsx`, `ui/site/HangarCard.jsx`, `app/useSiteActions.js`
- Modify: `app/App.jsx` (vira o roteador), `app/useLayoutStore.js` (troca de hangar ativo e históricos), `ui/shell/TopBar.jsx` (caminho e botão), `styles/` (um arquivo novo `15-site.css`, importado no fim de `index.css`)

**Interfaces:**
- Produces:
  - `useLayoutStore` passa a ter:
    - `mode: "site" | "hangar"` e `setMode`.
    - `activeId` e `openHangar(id)`. `openHangar` grava o layout atual na fábrica, troca `activeId`, carrega `layoutOf` do prédio e passa a usar o histórico desse prédio (um `Map` por `id`).
    - `siteHistory`, com `stepSiteHistory(direction)` e `applySite(factory)`. `applySite` registra o passo no histórico do pátio, com o mesmo agrupamento de 700 ms.
    - Ctrl+Z e Ctrl+Y usam o histórico do modo atual.
  - `useSiteActions({ factory, applySite, setNotice })` → `{ add(), move(id, pose), rotate(id, deg, free), update(id, patch), remove(id) }`. Cada uma usa as funções da Task 2 e, quando elas devolvem `null`, mostra um aviso:
    - colisão: "Não cabe aqui: precisa de 6 m livres em volta.";
    - menor que o conteúdo: "Não dá para diminuir: há itens perto da borda.";
    - último prédio: "A fábrica precisa de pelo menos um hangar."
  - `HangarCard`:
    - mostra o código (`.log-code`), o nome editável e o tamanho com duas barras, iguais ao `HallSizeCard`, cujo mínimo vem do conteúdo;
    - portões com duas chaves, "Ponta esquerda" e "Ponta direita";
    - docas com os botões 0, 1 e 2;
    - botões "Entrar" (principal) e "Apagar" (`HoldButton` de 2 s, escondido quando só resta um hangar).
  - Barra de cima:
    - no hangar, mostra o caminho "Fábrica › `H-01` Nome", e clicar em "Fábrica" volta ao pátio;
    - no pátio, mostra "+ Hangar" e a busca. A busca continua procurando só no hangar ativo até a entrega 3; no pátio ela fica desativada, com o placeholder "Entre num hangar para buscar".
  - Ao abrir, o app vai para o pátio se houver mais de um hangar; com um só, vai direto ao hangar, como hoje.

- [ ] **Step 1:** Mover o JSX de hoje para `HangarScreen.jsx` sem mudar comportamento. `npm test` e o roteiro de fumaça do hangar da entrega 0 passando.
- [ ] **Step 2:** Implementar o modo pátio, o card, as ações e os históricos.
- [ ] **Step 3:** `npm test`, `npx vite build` e o teste de arquitetura passando: `App.jsx`, `HangarScreen.jsx` e `SiteScreen.jsx` com no máximo 300 linhas.
- [ ] **Step 4: Fumaça:**
  - (a) Criar 3 hangares e mover um até colidir: fica vermelho e volta.
  - (b) Girar com R e com Shift+R.
  - (c) Mudar tamanho, portões e docas: a casca muda; no hangar, os portões e docas aparecem iguais.
  - (d) Renomear: o selo e o caminho atualizam.
  - (e) Apagar com segurar 2 s; o último hangar não tem o botão.
  - (f) Entrar, mexer num kanban, voltar ao pátio, entrar de novo: a mudança está lá.
  - (g) Ctrl+Z no pátio desfaz a movimentação, e no hangar desfaz o kanban.
  - (h) Recarregar a página: o pátio volta igual.
  - (i) Celular (390×844): a cena fica no topo e o card do hangar embaixo.
  - Sem erros no console.
- [ ] **Step 5:** Commit `feat: tela do pátio com hangares editáveis`.

### Task 7: Demonstração com dois hangares, conjunto "Fábrica" e desempenho

**Files:**
- Modify: `domain/hangar/layout.js` ou `domain/demo/` (a fábrica inicial), `app/factoryStorage.js` (a fonte `"new"` usa a fábrica de demonstração), `dev/worstCase.js` (adicionar `factory`), `dev/DevDataToggle.jsx`

**Interfaces:**
- Produces:
  - `demoFactory() → factory` com dois hangares:
    - H-01 "Montagem final KC-390", com o conteúdo de hoje;
    - H-02 "Montagem Super Tucano", 50×36, com 2 kanbans e as áreas da demonstração que couberem.
    - Ficam lado a lado com 20 m entre eles.
  - `?data=factory` (só em desenvolvimento): 10 hangares de 60×44 numa grade 5×2 com 20 m entre eles, cada um com 12 kanbans. Nunca é gravado.

- [ ] **Step 1: Write the failing test:** `demoFactory()` passa por `sanitizeFactory` sem perdas e sem colisão (`canPlace` de cada um).
- [ ] **Step 2:** implementar.
- [ ] **Step 3: Medir** com `?data=factory` no pátio, vista geral: `__site.stats()` dá `calls ≤ 300` e `triangles ≤ 500000`. Anotar os números no relatório; se passar do limite, reduzir as cascas antes de seguir.
- [ ] **Step 4:** Commit `feat: fábrica de demonstração e conjunto de teste com 10 hangares`.

### Task 8: Revisão final e entrega

- [ ] **Step 1:** `npm test`, `npx vite build` e as fumaças das Tasks 6 e 7.
- [ ] **Step 2:** Copiar para a pasta do Wel, em CRLF, todos os arquivos alterados e criados desde `origin/main` (`git diff --name-only --diff-filter=AMR origin/main`); confirmar que não há arquivos apagados. Commit sugerido: `feat: pátio com hangares editáveis (entrega 2)`.
- [ ] **Step 3:** Avisar o Wel: a fábrica nova abre com dois hangares; quem já tem dados continua com o H-01 e cria os outros com "+ Hangar".
