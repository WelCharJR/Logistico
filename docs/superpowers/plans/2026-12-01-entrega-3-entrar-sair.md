# Entrega 3 — Entrar e sair dos hangares; busca entre hangares: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A câmera voa do pátio para dentro do hangar (o telhado esmaece e o interior aparece) e volta. A busca procura em todos os hangares e leva à caixa certa. O link `?hangar=H-02` abre direto no hangar.

**Architecture:**
- **Decisão do controlador:** o "mundo único" é visual. O interior continua montado na origem, como hoje, e nenhum código do hangar muda de coordenada.
- O palco do hangar ganha a **camada do pátio** (`createSiteLayer`) dentro de um grupo com a **pose inversa** do hangar ativo. Assim, os outros hangares e o gramado aparecem em volta, no lugar certo, e a casca do hangar ativo fica escondida.
- **Passagem entre as telas:**
  - O voo de entrada acontece no palco do pátio: a câmera vai até o portão e o telhado esmaece.
  - No fim do voo, a tela troca para o hangar com a câmera **na pose equivalente**, convertida para coordenadas locais. Em seguida, a câmera do hangar completa o voo até a vista do interior.
  - A saída faz o caminho inverso.
- **Abertura do interior:** a montagem do hangar é distribuída em quadros, para o voo não engasgar.

**Tech Stack:** React 18, Vite 5, Three.js 0.187, node:test.

**Spec:** `docs/superpowers/specs/2026-12-01-fabrica-multi-hangar-design.md` (seções "Entrar e sair", "Busca", "Metas de desempenho" e a linha 3 da tabela "Entregas").

## Global Constraints

- Formas de entrar: duplo clique na casca, botão "Entrar" no card, resultado de busca e link `?hangar=H-02`. Para sair, o botão "Fábrica" no caminho da barra de cima.
- Durante a entrada, o telhado do hangar esmaece. A câmera vai até o portão mais próximo da câmera (ponta esquerda ou direita, se existir). Se o hangar não tiver portão, ela vai até a porta de pessoal, na frente.
- Só o hangar ativo tem interior. Os outros aparecem só como casca. Fica guardado em cache apenas o último hangar visitado (o palco dele fica montado e escondido, sem desenhar).
- **Desempenho:** a entrada num hangar com 120 kanbans (`?data=many` dentro de uma fábrica) não pode ter nenhum quadro acima de 50 ms durante o voo. Dentro do hangar, o desempenho segue igual ao de hoje.
- **Busca:** procura em todos os hangares. Cada resultado mostra `H-02 · K-01 · código`. Escolher um resultado entra no hangar (se for outro) e voa até a caixa.
- Os grupos da gaveta de materiais mostram o código do hangar de cada caixa.
- Movimento reduzido (`prefers-reduced-motion`): sem voo. A tela troca na hora, como na entrega 2.
- Sem dependências novas. Camadas e teto de 300 linhas (`architecture.test.js`). Interface em português, sem exclamação, no padrão visual atual.
- Commits só locais no sandbox. Entrega ao Wel por cópia em CRLF no fim.

## Review Focus

1. **Entrar e sair rápido várias vezes:** nenhum contexto WebGL nem ouvinte de eventos fica acumulado. Fumaça na Task 4: 10 idas e voltas; a contagem de contextos e `renderer.info.memory` voltam ao início.
2. **Hangar girado (90°, 180° e livre):** a câmera ao entrar continua apontando para o mesmo lugar visto do pátio, e os outros hangares vistos de dentro estão onde deveriam. Testes na Task 1 e fumaça na Task 3.
3. **`?hangar=` com código inexistente ou minúsculo:** `?hangar=h-02` abre o H-02. Um código que não existe abre o pátio com um aviso, sem erro. Teste na Task 5.
4. **Busca por um código presente em vários hangares:** todos aparecem, agrupados por hangar, e escolher um não seleciona caixa no hangar errado. Teste na Task 5.
5. **Clicar numa casca de fora estando dentro de um hangar:** um clique simples não faz nada; o duplo clique entra naquele hangar com voo. Fumaça na Task 4.

---

### Task 1: Transformações de pose e câmera (puro)

**Files:**
- Create: `domain/factory/pose.js`, `pose.test.js`

**Interfaces:**
- Produces:
  - `toLocal(building, { x, z }) → { x, z }` e `toWorld(building, { x, z }) → { x, z }`, com a mesma convenção de giro de `site.js` (graus, igual a `rotation.y` do Three).
  - `viewToLocal(building, view) → view` e `viewToWorld(building, view) → view`. Aqui `view = { angle, radius, x, z }`, o formato do `viewRef` dos dois palcos. O ponto central é convertido, e `angle` recebe a rotação do prédio subtraída ou somada (em radianos, normalizada para −π…π).
  - `entryPoint(building, cameraWorld: { x, z }) → { x, z, facing }`. Devolve o portão (centro da ponta esquerda ou direita, só os que existem) mais próximo de `cameraWorld`; sem portão, devolve a porta de pessoal (centro da frente). É dado em coordenadas do mundo, e `facing` é o ângulo para olhar para dentro.

- [ ] **Step 1: Write the failing tests**

```js
test("toWorld e toLocal são inversos para giro qualquer", () => { /* 200 pontos e giros pseudoaleatórios (LCG com semente): toLocal(b, toWorld(b, p)) ≈ p com erro < 1e-9 */ });
test("giro de 90° leva o eixo x local para -z do mundo", () => { /* b em (100,0) rotation 90: toWorld(b,{x:10,z:0}) ≈ {x:100, z:-10} — mesma convenção de footprint em site.js */ });
test("viewToLocal e viewToWorld são inversos", () => {});
test("entryPoint escolhe o portão mais perto e cai na porta de pessoal sem portões", () => { /* hangar 60×44 em (0,0): câmera em (200,0) → portão direito (x≈30); câmera em (-200,0) → esquerdo; gates {start:false,end:false} → frente (z≈22) */ });
```

- [ ] **Step 2:** os testes falham. **Step 3:** implementar. **Step 4:** `npm test` passando. **Step 5:** Commit `feat: transformações de pose entre pátio e hangar`.

### Task 2: Telhado separado na casca e esmaecimento

**Files:**
- Modify: `scene/site/buildShell.js`, `buildShell.test.js`, `scene/site/createSiteLayer.js`, `createSiteLayer.test.js`

**Interfaces:**
- Produces:
  - O telhado vira uma malha própria em `buildShell`, com `userData.role = "roof"` e material próprio. A casca continua com no máximo 12 malhas.
  - `createSiteLayer` ganha `setRoofOpacity(id, a: 0..1)`: com `a < 1` o material fica transparente, e com `a === 0` o telhado fica invisível. Ganha também `setHidden(id, hidden)`, que esconde a casca e o selo daquele prédio.

- [ ] **Step 1: Write the failing tests:**
  - a casca tem exatamente uma malha com `role === "roof"`, e o total continua ≤ 12;
  - `setRoofOpacity(id, 0.5)` muda só o telhado daquele prédio;
  - `setHidden` esconde casca e selo, e um `sync` posterior respeita isso.
- [ ] **Step 2:** os testes falham. **Step 3:** implementar. **Step 4:** `npm test` passando; com `?data=factory`, `__site.stats()` dá `calls ≤ 100`.
- [ ] **Step 5:** Commit `feat: telhado separado na casca`.

### Task 3: O pátio em volta do hangar

**Files:**
- Modify: `scene/hangar/createStage.js`, `scene/hangar/useHangarScene.js`, `scene/hangar/buildHall.js` (piso), `app/HangarScreen.jsx`

**Interfaces:**
- Consumes: `createSiteLayer` (Task 2), `toLocal` (Task 1).
- Produces:
  - `createStage(host, layout, opts)` aceita `opts.site = { factory, activeId }`. Quando presente:
    - cria `siteRoot = new THREE.Group()` com a pose inversa do hangar ativo, ou seja, posição `toLocal` da origem do mundo e rotação `-rotation`;
    - chama `createSiteLayer(siteRoot, factory)` e `setHidden(activeId, true)`;
    - não monta o terreno grande do hangar (`ground` de `buildFloor`), porque o gramado do pátio faz esse papel. A laje e o piso do hangar ficam, com o piso a 0,002 acima da laje, como hoje.
  - A sombra continua cobrindo só o hangar ativo.
  - Os outros hangares respondem só ao duplo clique, chamando `onEnterOther(id)`, que vem do `HangarScreen`.
  - `useHangarScene` recebe `factory` e chama `site.sync(factory)` quando ela muda, sem recriar o palco.

- [ ] **Step 1:** implementar.
- [ ] **Step 2:** `npm test` e `npx vite build` passando.
- [ ] **Step 3: Fumaça:**
  - Fábrica de demonstração: dentro do H-01, girando a câmera, o H-02 aparece do lado certo, a 20 m.
  - Com o H-02 girado 90° no pátio: dentro dele, o H-01 aparece no lugar coerente com o pátio. Comparar capturas do pátio e do interior.
  - Sem z-fighting entre o gramado e a laje.
  - O desempenho dentro do hangar com `?data=many` fica igual ao de hoje, com uma diferença de até +30 chamadas de desenho.
- [ ] **Step 4:** Commit `feat: pátio visível em volta do hangar`.

### Task 4: Voo de entrada e saída, montagem por partes e cache

**Files:**
- Create: `app/useHangarTransition.js`, `scene/site/flyIn.js`
- Modify: `scene/site/useSiteScene.js`, `scene/hangar/useHangarScene.js` (e onde os kanbans são montados), `app/App.jsx`, `app/SiteScreen.jsx`, `app/HangarScreen.jsx`

**Interfaces:**
- Consumes: `entryPoint`, `viewToLocal`, `viewToWorld` (Task 1); `setRoofOpacity` (Task 2).
- Produces:
  - `flyIn(stage, layer, building, { onDone })` no pátio: 900 ms, com `--ease-in-out` igual ao usado em `cameraFlight`. A câmera vai do ponto atual até `entryPoint` (radius 18, voltada para dentro), enquanto o telhado passa de 1 para 0. No fim, chama `onDone(viewWorld)`.
  - `useHangarTransition()` → `{ phase: "site" | "entering" | "hangar" | "leaving", enter(id), leave() }`.
    - `enter(id)`: grava o layout ativo, dispara `flyIn` e, no `onDone`, troca para o hangar com `viewRef.current = viewToLocal(b, viewWorld)`. O hangar então completa o voo até a vista padrão (a `cameraFlight` de hoje).
    - `leave()` faz o inverso: a câmera do hangar volta ao portão; a tela troca para o pátio com `viewToWorld`; o telhado volta de 0 para 1 e a câmera recua até a vista anterior do pátio.
    - Com `prefers-reduced-motion`, troca direto.
  - **Montagem por partes:** o palco do hangar monta o galpão e os enfeites na hora, e os kanbans em lotes, com um orçamento de 8 ms por quadro. Os que ainda não foram montados não aparecem, e o clique só considera os já montados.
  - **Cache:** o último `HangarScreen` visitado fica montado e escondido (`display: none`, laço de desenho parado) enquanto o pátio está na tela. Entrar de novo no mesmo hangar reaproveita o palco. Entrar em outro desmonta o anterior.

- [ ] **Step 1:** implementar.
- [ ] **Step 2:** `npm test` e `npx vite build` passando; arquivos com no máximo 300 linhas.
- [ ] **Step 3: Medir:** usar uma fábrica com 2 hangares em que um tem os 120 kanbans de `?data=many`. Pode ser um conjunto novo de desenvolvimento, `?data=factory-many`, que nunca é gravado. Gravar a duração de cada quadro durante a entrada com `performance.now()` num `requestAnimationFrame`. **Nenhum quadro acima de 50 ms**; anotar o maior no relatório.
- [ ] **Step 4: Fumaça:**
  - (a) Entrar pelo card, pelo duplo clique e pelo duplo clique numa casca vista de dentro.
  - (b) Sair pelo "Fábrica".
  - (c) Hangar sem portão: a câmera entra pela porta de pessoal.
  - (d) Hangar girado 90°.
  - (e) Repetir 10 vezes entrar e sair: a contagem de contextos fica no máximo em 2, e `renderer.info.memory` volta ao início.
  - (f) Com `reduced-motion`, a troca é direta.
  - Sem erros no console.
- [ ] **Step 5:** Commit `feat: voo para entrar e sair dos hangares`.

### Task 5: Busca entre hangares, gaveta e `?hangar=`

**Files:**
- Create: `domain/search/searchFactory.js`, `searchFactory.test.js`
- Modify: `app/useMaterialSearch.js`, `ui/shell/SearchBox.jsx`, `ui/inventory/InventoryDrawer.jsx`, `domain/stock/inventoryGroups.js` (aceitar a fábrica), `app/useLayoutStore.js` ou `app/App.jsx` (link), `app/SiteScreen.jsx`

**Interfaces:**
- Produces:
  - `searchFactory(factory, query) → [{ buildingId, buildingName, kanbanId, slotId, code, name, qty, unit }]`. Usa as mesmas regras de correspondência da busca de hoje, aplicadas ao conteúdo de cada prédio, e ordena primeiro pelo hangar e depois como hoje.
  - `groupInventory(factory | kanbans, filter)`: quando recebe uma fábrica, cada caixa traz `buildingId`. A lista agrupada mostra o hangar como `H-02` (`.log-code`) em cada caixa.
  - Barra de busca:
    - No pátio, ela volta a funcionar.
    - Os resultados mostram `H-02 · K-01 · código`.
    - Escolher um resultado chama `enter(buildingId)` (Task 4) e, quando o hangar abre, `openFromSearch({ kanbanId, slotId })`, como hoje.
    - Dentro de um hangar, os resultados do próprio hangar vêm primeiro, e os de outros hangares fazem a mesma entrada.
  - `parseHangarParam(search: string, factory) → id | null`: não diferencia maiúsculas. Ao abrir, se o código existir, entra direto no hangar, sem voo. Se não existir, abre o pátio e mostra o aviso "Hangar H-09 não encontrado."

- [ ] **Step 1: Write the failing tests**

```js
test("busca acha o código em todos os hangares, agrupado por hangar", () => { /* fábrica com NAS1097 em H-01/K-01 e H-02/K-02 → 2 resultados, buildingId ["H-01","H-02"] */ });
test("busca vazia não devolve nada", () => {});
test("parseHangarParam aceita minúsculas e recusa inexistente", () => { /* "?hangar=h-02" → "H-02"; "?hangar=H-09" → null; "" → null */ });
test("groupInventory com fábrica marca o hangar de cada caixa", () => {});
```

- [ ] **Step 2:** os testes falham. **Step 3:** implementar. **Step 4:** `npm test` e `npx vite build` passando.
- [ ] **Step 5: Fumaça:**
  - No pátio, buscar "NAS1097" e escolher um resultado do H-02: entra com voo e voa até a caixa.
  - Dentro do H-01, escolher um resultado do H-02: sai, entra no H-02 e chega à caixa.
  - Abrir `?hangar=h-02`: entra direto no H-02.
  - Abrir `?hangar=H-09`: fica no pátio, com o aviso.
  - Na gaveta, cada caixa mostra o código do hangar.
- [ ] **Step 6:** Commit `feat: busca entre hangares e link direto`.

### Task 6: Revisão final e entrega

- [ ] **Step 1:** `npm test`, `npx vite build` e as fumaças das Tasks 3, 4 e 5.
- [ ] **Step 2:** Copiar para a pasta do Wel, em CRLF, os arquivos alterados e criados desde `origin/main` (`git diff --name-only --no-renames --diff-filter=AM origin/main`), conferindo que nada foi apagado. Commit sugerido: `feat: entrar e sair dos hangares e busca entre hangares (entrega 3)`.
