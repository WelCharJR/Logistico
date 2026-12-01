# Entrega 0 — Reorganização do código: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganizar `src/projects/logistica/` por responsabilidade (app, domain, scene, ui, styles, dev) e dividir `useHangarScene.js` (1.100 linhas) e `App.jsx` (950 linhas) sem mudar nenhum comportamento.

**Architecture:** Na 0a, um script (`scripts/reorganize.mjs`) faz os `git mv` e reescreve as importações relativas; depois o CSS é dividido em arquivos por região, importados na ordem original. Na 0b, os dois arquivos grandes são quebrados em módulos com fábricas (`createX(stage, deps)`) e hooks (`useX()`), mantendo o código das funções como está. Um teste de arquitetura passa a vigiar as camadas e o tamanho dos arquivos.

**Tech Stack:** React 18, Vite 5, Three.js 0.187, node:test (Node ≥ 20), git.

**Spec:** `docs/superpowers/specs/2026-12-01-fabrica-multi-hangar-design.md` (seção "Organização do código (entrega 0)").

## Global Constraints

- Nenhuma mudança de comportamento: tela, animações, atalhos, gravação e dados ficam idênticos.
- Os testes atuais (78) passam ao fim de cada task, mais os novos desta entrega.
- Nada novo em `dependencies`/`devDependencies`.
- Importações só descem: `app` → `ui` → `scene` → `domain`; `dev` só é importado por `app`. `domain` não importa `react`, `react-dom`, `three` nem `lucide-react`. Arquivos `*.test.js` estão fora da regra de camadas.
- Teto de 300 linhas por arquivo `.js`/`.jsx` (testes e CSS fora), com exceções listadas e justificadas no teste de arquitetura.
- Quem implementa não faz commit nem push: o Wel faz. Os pontos de "Commit" abaixo são **entregas ao Wel** (arquivos convertidos para CRLF e copiados para `C:\Users\Usuario\Downloads\Projeto\Logistico\…`) seguidas da mensagem de commit sugerida.
- Caminhos e importações com `/`, também no Windows.

## Review Focus

1. **Importação esquecida que só quebra em execução** (import dinâmico, `new URL(…, import.meta.url)`, caminho em string): o build do Vite precisa passar e uma busca pelos nomes de pasta antigos não pode achar nada — passo na Task 2.
2. **Script rodado no Windows** (PowerShell, separador `\`): as importações reescritas não podem ter `\` — teste na Task 1.
3. **Arquivos com CRLF** (os do Wel são CRLF): a reescrita preserva as quebras de linha — teste na Task 1.
4. **Árvore do git suja ou arquivo não rastreado**: o script se recusa a rodar e diz por quê — teste na Task 1.
5. **Divisão do `useHangarScene` deixando sobra ao recriar a cena** (trocar o tamanho do hangar recria tudo): ouvintes e geometrias precisam ser liberados — passo de fumaça na Task 5 compara `renderer.info.memory` antes e depois de redimensionar duas vezes.

---

## Mapa de arquivos

Prefixo `src/projects/logistica/` (P) omitido. Testes `X.test.js` acompanham `X.js`.

| De | Para |
|---|---|
| `App.jsx` | `app/App.jsx` |
| `constants.js` | `domain/constants.js` |
| `data/layout.js` | `domain/hangar/layout.js` |
| `scene/hallSize.js`, `scene/placement.js`, `scene/stationLayout.js` | `domain/hangar/` |
| `data/stationStatus.js` | `domain/stations/` |
| `data/stock.js`, `data/inventoryGroups.js` | `domain/stock/` |
| `data/searchMemory.js` | `domain/search/` |
| `data/history.js` | `domain/history/` |
| `data/demoAreas.js`, `data/demoContents.js` | `domain/demo/` |
| `data/worstCase.js`, `components/DevDataToggle.jsx` | `dev/` |
| `scene/theme.js`, `scene/cameraFlight.js`, `scene/orbitMomentum.js`, `scene/dayNight.js`, `scene/occlusion.js` | `scene/core/` |
| `scene/hoverMotion.js`, `scene/liftMotion.js`, `scene/pinMotion.js`, `scene/stageSweep.js` | `scene/motion/` |
| `scene/route.js`, `scene/buildNavigator.js` | `scene/nav/` |
| `hooks/useHangarScene.js` e os demais `scene/*.js` (buildHall, buildProps, buildKanban, binModel, rackLod, buildStation, buildAreaDecor, buildDrawn, buildFlow, buildSupply, buildWorkers, buildPins, buildDragFx, createHoverFx, createPreview) | `scene/hangar/` |
| `components/TopBar.jsx`, `ScenePanel.jsx`, `KpiCards.jsx` | `ui/shell/` |
| `components/DetailCard.jsx`, `AreaCard.jsx`, `AreaPresetCard.jsx`, `HallSizeCard.jsx`, `KanbanModal.jsx`, `ListCard.jsx`, `TrackCard.jsx`, `NavCard.jsx` | `ui/hangar/` |
| `components/InventoryDrawer.jsx` | `ui/inventory/` |
| `components/HoldButton.jsx` | `ui/common/` |
| `logistica.css` | `styles/index.css` (depois dividido na Task 3) |

`src/App.jsx` (fora de P) importa `./projects/logistica/App.jsx`; essa importação também é reescrita.

---

### Task 0: Sincronizar antes de começar

- [ ] **Step 1:** Pedir ao Wel para commitar e dar push em tudo que está pendente (unslop, hangar, gaveta agrupada, specs).
- [ ] **Step 2:** `git pull` na cópia de trabalho. Esperado: `git status --porcelain` vazio e `npm test` com 78 passando.
- [ ] **Step 3:** Capturar a referência visual (Chrome swiftshader, 1440×900, `?data=` padrão): tela inicial, kanban K-01 selecionado, gaveta de materiais aberta, modal "Ampliar e ver caixas". Guardar como `baseline-*.png` fora do repositório.

### Task 1: Script de reorganização

**Files:**
- Create: `scripts/reorganize.mjs`
- Test: `scripts/reorganize.test.mjs`

**Interfaces:**
- Produces:
  - `MOVES: Record<string, string>` — mapa da tabela acima, com caminhos relativos à raiz do repositório (`"src/projects/logistica/data/stock.js": "src/projects/logistica/domain/stock/stock.js"`), incluindo os testes.
  - `newPathOf(oldPath: string): string` — destino ou o próprio caminho.
  - `rewriteSpecifiers(code: string, oldFile: string, newFile: string): string` — reescreve importações relativas (`import … from`, `export … from`, `import "x.css"`, `import("…")`) resolvendo contra o local antigo e recalculando contra o novo; não toca em especificadores não relativos.
  - `assertClean(porcelain: string, tracked: Set<string>): void` — lança erro com mensagem em português se houver mudança pendente ou se alguma origem de `MOVES` não estiver rastreada.
  - CLI: `node scripts/reorganize.mjs` (simulação: lista movimentos e quantos arquivos terão importações reescritas) e `--apply` (executa `git mv` para cada entrada, depois reescreve todos os `.js`/`.jsx`/`.mjs` rastreados sob `src/`).

- [ ] **Step 1: Write the failing tests** em `scripts/reorganize.test.mjs`:

```js
test("arquivo que mudou de pasta aponta para o vizinho que ficou", () => {
  const out = rewriteSpecifiers('import { a } from "./y.js";\n', "src/a/x.js", "src/b/x.js");
  assert.equal(out, 'import { a } from "../a/y.js";\n');
});
test("os dois mudaram: usa o destino do importado", () => {
  // usa MOVES real: data/stock.js e data/stationStatus.js vão para domain/stock e domain/stations
  const out = rewriteSpecifiers('import { s } from "./stock.js";', "src/projects/logistica/data/stationStatus.js", "src/projects/logistica/domain/stations/stationStatus.js");
  assert.equal(out, 'import { s } from "../stock/stock.js";');
});
test("CSS, export from e import dinâmico", () => {
  const code = 'import "./logistica.css";\nexport { x } from "./scene/theme.js";\nconst m = import("./scene/route.js");';
  const out = rewriteSpecifiers(code, "src/projects/logistica/App.jsx", "src/projects/logistica/app/App.jsx");
  assert.match(out, /import "\.\.\/styles\/index\.css";/);
  assert.match(out, /from "\.\.\/scene\/core\/theme\.js"/);
  assert.match(out, /import\("\.\.\/scene\/nav\/route\.js"\)/);
});
test("pacotes não mudam, CRLF é preservado e não há barra invertida", () => {
  const code = 'import * as THREE from "three";\r\nimport { k } from "./constants.js";\r\n';
  const out = rewriteSpecifiers(code, "src/projects/logistica/App.jsx", "src/projects/logistica/app/App.jsx");
  assert.ok(out.includes('from "three";\r\n'));
  assert.ok(out.includes('from "../domain/constants.js";\r\n'));
  assert.ok(!out.includes("\\"));
});
test("src/App.jsx passa a importar app/App.jsx", () => {
  const out = rewriteSpecifiers('import L from "./projects/logistica/App.jsx";', "src/App.jsx", "src/App.jsx");
  assert.equal(out, 'import L from "./projects/logistica/app/App.jsx";');
});
test("MOVES: destinos únicos e dentro das pastas novas", () => {
  const targets = Object.values(MOVES);
  assert.equal(new Set(targets).size, targets.length);
  for (const t of targets) assert.match(t, /^src\/projects\/logistica\/(app|domain|scene\/(core|motion|nav|hangar)|ui\/(shell|hangar|inventory|common)|styles|dev)\//);
});
test("assertClean recusa árvore suja e origem não rastreada", () => {
  const tracked = new Set(Object.keys(MOVES));
  assert.throws(() => assertClean(" M package.json\n", tracked), /mudanças pendentes/);
  assert.throws(() => assertClean("", new Set()), /não rastreado/);
  assert.doesNotThrow(() => assertClean("", tracked));
});
```

- [ ] **Step 2:** `node --test scripts/reorganize.test.mjs` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar com `node:path/posix`, `node:child_process` (`execFileSync("git", [...])`) e `node:fs`. O `--apply` chama `assertClean` antes de qualquer `git mv` e imprime cada movimento.
- [ ] **Step 4:** `node --test scripts/reorganize.test.mjs` → PASS. `npm test` → 78 + 7 passando.
- [ ] **Step 5: Ensaio na cópia de trabalho** (árvore limpa da Task 0): rodar `node scripts/reorganize.mjs --apply`, depois `npm test` e `npx vite build`. Esperado: tudo passa. Desfazer com `git reset --hard && git clean -fd src` (só nesta cópia; nunca na máquina do Wel).
- [ ] **Step 6: Entrega:** copiar `scripts/reorganize.mjs` e o teste para a pasta do Wel. Commit sugerido: `chore: script de reorganização do logistica`.

### Task 2: Aplicar a reorganização e o teste de arquitetura

**Files:**
- Create: `src/projects/logistica/architecture.test.js`, `src/projects/logistica/README.md`
- Modify: tudo da tabela (via script)

**Interfaces:**
- Consumes: `scripts/reorganize.mjs --apply` (Task 1).
- Produces: a árvore nova; `EXCEPTIONS: Record<string, string>` em `architecture.test.js` (caminho relativo a P → motivo).

- [ ] **Step 1: Write the failing test** `architecture.test.js` (lê os arquivos com `fs` e extrai os especificadores com a mesma regex do script):

```js
test("domain não importa React, Three nem camadas de cima", …);  // falha se algum domain/**/*.js(x) não-teste importar react|react-dom|three|lucide-react ou resolver fora de domain/
test("scene não importa ui, app nem dev", …);
test("ui não importa app nem dev", …);
test("arquivos com até 300 linhas, salvo exceções justificadas", …); // e toda exceção listada existe e tem mais de 300 linhas
```

  `EXCEPTIONS` nesta task: `scene/hangar/buildStation.js` ("catálogo das estações; dividir por estação na entrega 4"), `scene/nav/route.js` ("algoritmo de rota coeso"), `app/App.jsx` e `scene/hangar/useHangarScene.js` ("temporário: divididos na Task 4 e 5").
- [ ] **Step 2:** `node --test src/projects/logistica/architecture.test.js` → FAIL (as pastas ainda não existem: o teste de exceções acusa `app/App.jsx` ausente).
- [ ] **Step 3:** `node scripts/reorganize.mjs --apply` na cópia de trabalho.
- [ ] **Step 4:** `npm test` → todos passando; `npx vite build` → sem erro; `grep -rnE "\"\.\.?/(components|hooks|data)/|/logistica\.css" src` → nada.
- [ ] **Step 5:** Escrever `src/projects/logistica/README.md` com a árvore de pastas, uma linha por pasta e as quatro regras (camadas, 300 linhas, teste ao lado, `dev` só em `app`).
- [ ] **Step 6: Verificação visual:** as quatro capturas da Task 0 de novo; diferença só onde há animação (empilhadeira, operadores).
- [ ] **Step 7: Entrega:** o Wel roda, na máquina dele, com a árvore limpa: `node scripts/reorganize.mjs` (confere a lista) e `node scripts/reorganize.mjs --apply`; depois `npm test`. Em seguida recebe `architecture.test.js` e `README.md`. Commit sugerido: `refactor: reorganiza logistica em app/domain/scene/ui/styles/dev`. Depois do push, `git pull` aqui e conferir que a cópia bate com a dele.

### Task 3: Dividir o CSS por região

**Files:**
- Modify: `src/projects/logistica/styles/index.css` (passa a ter só `@import`)
- Create: `styles/00-tokens.css` … `styles/13-signature.css`

**Interfaces:**
- Produces: `styles/index.css` com `@import "./NN-nome.css";` na ordem numérica; nenhum outro arquivo importa CSS.

- [ ] **Step 1:** Cortar o conteúdo atual de `index.css` em blocos **contíguos, na ordem original**, nos comentários de seção já existentes: `00-tokens` (variáveis, base, botões, cena), `01-topbar` (barra superior e busca), `02-tools` (indicadores, trilhos, painel de desenho, mira), `03-cards` (cards, detalhe, área, lista, trilha, tamanho), `04-nav-card` (GPS), `05-drawer` (gaveta), `06-kanban-modal`, `07-responsive` (visualização, telas médias, celular, reduzir movimento), `08-hold-timelapse`, `09-clean-screen` (selo, menu, pílula da lista), `10-dev`, `11-search-memory`, `12-percent-and-inventory` (percentuais e estoque agrupado), `13-signature` (`.log-code`) — se a ordem real dos blocos no arquivo diferir, a numeração segue o arquivo, não esta lista.
- [ ] **Step 2: Verificar que nada mudou:** `diff <(git show HEAD:src/projects/logistica/styles/index.css) <(cat src/projects/logistica/styles/[0-9]*.css)` → sem diferença (no máximo quebras de linha entre blocos).
- [ ] **Step 3:** `npx vite build` → sem erro; capturas da Task 0 iguais.
- [ ] **Step 4: Entrega** (só arquivos novos e `index.css` sobrescrito). Commit sugerido: `refactor: divide o CSS do logistica por região`.

### Task 4: Dividir `useHangarScene.js`

**Files:**
- Modify: `scene/hangar/useHangarScene.js` (fica só o hook: refs, efeitos de sincronização, chamada das fábricas e limpeza)
- Create, todos em `scene/hangar/`:
  - `createStage.js` — renderizador, cena, câmera, luzes, grade, camadas, galpão, enfeites, dia e noite (hoje ~linhas 113–180)
  - `drawnLayer.js` — áreas e caminhos desenhados, varreduras de etapa, linhas de abastecimento (~181–350)
  - `introAnimation.js` — animação de abertura (~351–389)
  - `cameraRig.js` — controles, voo, enquadramento (~390–440)
  - `picking.js` — estantes clicáveis, encaixe, fantasma, rótulo, `rayInHome` (~441–571)
  - `pointerInput.js` — `onDown`, `onMove`, `onUp`, duplo clique e registro dos ouvintes (~572–834)
  - `searchFocus.js` — abrir pela busca, brilhos, oclusão (~835–929)
  - `drawLoop.js` — o quadro (`draw`) (~930–1059)

**Interfaces:**
- Produces (nomes exatos; o corpo é o código atual movido):
  - `createStage(host, layout, opts) → stage` — `stage` é um objeto com tudo o que as partes compartilham: `{ scene, camera, renderer, bounds, k, layers, hall, props, dayNight, kanbanMeshes, racks, state }`. Cada `let` hoje compartilhado entre partes (`hoveredSlot`, `dragging`, `navRoute`…) vira campo de `stage.state`.
  - `createDrawnLayer(stage, deps) → { sync(areas, paths), rootOf(id), stationOf(root), startSweep(area, phases, request), update(time), showSupply(id) }`
  - `createIntro(stage) → { update(time) }`
  - `createCameraRig(stage, deps) → { controls, update(), stop(), overview(radius) }`
  - `createPicking(stage, deps) → { pickableRacks(), snapPoint(x, z), showGhost(point), updateLabel(bin), rayInHome(bin) }`
  - `attachPointerInput(stage, parts, deps) → detach()`
  - `createSearchFocus(stage, parts, deps) → { openFromSearch(target, time), syncGlows(), updateOcclusion(damping) }`
  - `createDrawLoop(stage, parts, deps) → draw(time)`
  - `deps` = os `refs` e `setters` que o hook já recebe, repassados sem mudança de nome.
  - `useHangarScene(...)` mantém exatamente a mesma assinatura e o mesmo valor de retorno.

- [ ] **Step 1:** Remover a exceção `scene/hangar/useHangarScene.js` de `EXCEPTIONS`. `npm test` → FAIL no teste de 300 linhas.
- [ ] **Step 2:** Mover cada bloco para o seu arquivo, na ordem da lista, rodando `npx vite build` depois de cada um.
- [ ] **Step 3:** `npm test` → todos passando (inclusive o de 300 linhas e o de camadas).
- [ ] **Step 4: Fumaça no navegador** (`?data=` padrão e `?data=many`): passar o mouse e abrir uma caixa no primeiro clique; arrastar um kanban (sobe e cai, colisão em vermelho); Ctrl+Z e Ctrl+Y; buscar "NAS1097" e escolher um resultado (voa até a caixa, raio-X nas outras estantes); abrir a gaveta (cena congela: `__hangar.stats()` sem quadros novos); desenhar uma área; timelapse de uma estação; GPS até um kanban; girar a câmera (paredes em corte); recarregar a página (abertura toca uma vez).
- [ ] **Step 5: Vazamento:** anotar `__hangar.renderer.info.memory`, mudar o tamanho do hangar para "Médio" e voltar para "Compacto"; os números voltam ao valor anotado (±2).
- [ ] **Step 6: Entrega** (o hook sobrescrito e os 8 arquivos novos; `architecture.test.js` atualizado). Commit sugerido: `refactor: divide useHangarScene em partes`.

### Task 5: Dividir `App.jsx`

**Files:**
- Modify: `app/App.jsx` (estado de tela e JSX)
- Create, em `app/`:
  - `useLayoutStore.js` — layout, dados de desenvolvimento, histórico (desfazer/refazer) e gravação (atraso de 400 ms, `pagehide`, desmontagem)
  - `useMaterialSearch.js` — busca, código escolhido, memória de busca (recentes e favoritos), raio-X, `pickResult`, `pickFromList`
  - `useHangarNav.js` — GPS: localizar, destino, ranking, caminhada, chegada
  - `useHangarActions.js` — kanbans, caixas, itens, backup
  - `useDrawingTools.js` — ferramentas, áreas, caminhos, predefinições, timelapse, encaixe
  - `useKeyboardShortcuts.js` — o efeito de teclado

**Interfaces:**
- Produces:
  - `useLayoutStore({ devData }) → { layout, setLayout, layoutNowRef, stepHistory(direction: -1 | 1), canUndo, canRedo }`
  - `useMaterialSearch({ layout, ... }) → { query, changeQuery, pickedCode, searchResults, searchGroups, searchMemory, toggleFav, pickResult(kanban, slot), pickFromList(id) }`
  - `useHangarNav({ layout, ... }) → { navOpen, openNav(areaId?), closeNav(), locating, me, picking, destination, steps, walk, walked, startWalk(), … }` (os nomes atuais)
  - `useHangarActions({ setLayout, setNotice, ... }) → { addKanban, rotateKanban, renameKanban, openKanban, closeKanban, updateSlot, addItem, removeItem, exportBackup, importBackup }`
  - `useDrawingTools({ ... }) → { tool, chooseTool, pathType, choosePathType, draft, finishDrawing, cancelDrawing, placeArea, changeArea, rotateAreaBy, fitArea, updateArea, removeSelected, setPathWidth, startTimelapse, stopTimelapse, toggleSnap, … }`
  - `useKeyboardShortcuts(handlers) → void`
  - Os nomes das funções e estados são os de hoje; o que muda é onde vivem.

- [ ] **Step 1:** Remover a exceção `app/App.jsx` de `EXCEPTIONS`. `npm test` → FAIL no teste de 300 linhas.
- [ ] **Step 2:** Extrair um hook por vez, na ordem da lista, com `npx vite build` depois de cada um.
- [ ] **Step 3:** `npm test` → todos passando.
- [ ] **Step 4: Fumaça:** o roteiro da Task 4, mais: `?data=worst`, `?data=empty`, `?data=one` abrem sem erro no console; exportar backup e restaurar o mesmo arquivo; a chave de dados de teste não grava no localStorage (comportamento de hoje); mudar o tamanho do hangar; modo visualização.
- [ ] **Step 5: Entrega** (App sobrescrito, 6 hooks novos, `architecture.test.js` sem exceções temporárias). Commit sugerido: `refactor: divide App do logistica em hooks`.

### Task 6: Revisão final

- [ ] **Step 1:** `npm test`, `npx vite build` e as capturas da Task 0 comparadas lado a lado.
- [ ] **Step 2:** `wc -l` em todos os `.js`/`.jsx` de P: só `buildStation.js` e `route.js` acima de 300.
- [ ] **Step 3:** Pedir ao Graphify para conferir as dependências entre pastas (`graphify_file_neighbors` em `app/App.jsx` e `scene/hangar/useHangarScene.js`) depois que o Wel der push e o índice atualizar.
- [ ] **Step 4:** Resumo ao Wel: o que mudou de lugar, os arquivos novos e as duas exceções.
