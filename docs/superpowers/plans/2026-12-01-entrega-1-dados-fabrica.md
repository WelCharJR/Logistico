# Entrega 1 — Dados da fábrica (lista de prédios) e conversão: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guardar os dados como uma fábrica com lista de prédios (`version: 2`), convertendo os dados atuais em H-01 sem diferença visível, com backup no formato novo e aviso de armazenamento.

**Architecture:** Funções puras em `domain/factory/` montam, validam e convertem a fábrica. A gravação fica em `app/factoryStorage.js`, com o `localStorage` injetável para testes. `useLayoutStore` passa a guardar a fábrica, mas continua expondo `layout`/`setLayout` do hangar ativo. Assim, componentes, cena e histórico não mudam nesta entrega.

**Tech Stack:** React 18, Vite 5, node:test (Node ≥ 20).

**Spec:** `docs/superpowers/specs/2026-12-01-fabrica-multi-hangar-design.md` (seções "Dados", "Riscos" e a linha 1 da tabela "Entregas").

## Global Constraints

- Formato da fábrica, exatamente: `{ version: 2, site: { ground: "grass" }, buildings: [{ id, type: "hangar", name, x, z, rotation, width, depth, gates: { start, end }, docks, model, content: { kanbans, areas, paths } }] }`.
- Conversão do v1: `id: "H-01"`, `name: "Hangar 1"`, `x: 0`, `z: 0`, `rotation: 0`, `gates: { start: true, end: true }`, `docks: 2`, `model: null`, `width`/`depth` vindos de `sanitizeHall(layout.hall)`.
- Nova chave de gravação `logistica-fabrica-v2`. Os dados atuais (chave `logistica-hangar-v1`) são convertidos em H-01 na primeira abertura, por conveniência. **Decisão do Wel (2026-12-01): os dados atuais não precisam ser preservados**, então não há cópia de segurança, proteção da chave antiga nem leitura de backups antigos.
- Aviso de armazenamento a partir de 4 MB gravados (4.000.000 caracteres do JSON).
- Dados de teste (`?data=…`) nunca são gravados.
- Sem dependências novas. Camadas: `domain` não importa React, Three nem lucide-react, e as importações só descem (`app → ui → scene → domain`). Teto de 300 linhas por arquivo (`architecture.test.js`).
- Textos da interface em português, sem exclamação, no tom atual.
- Quem implementa não faz commit no repositório do Wel; os commits são locais no sandbox e a entrega é por cópia em CRLF no fim.

## Review Focus

1. **Dados v2 corrompidos** (JSON quebrado ou formato inválido): o app abre sem quebrar, com os dados atuais convertidos ou com o hangar de exemplo — teste na Task 3.
2. **Armazenamento cheio** (o `setItem` lança `QuotaExceededError`): aparece um aviso, nada quebra e o app continua funcionando — teste na Task 3.
3. **Arquivo de backup inválido ou de formato antigo**: aparece a mensagem de erro de hoje e nada muda — teste na Task 2.
4. **Campos desconhecidos no layout** (ex.: algo que uma versão futura grave) passam intactos por `makeHangar` → `layoutOf` — teste na Task 2.
5. **`setLayout` com função** (`setLayout((l) => …)`) continua funcionando depois da troca para a fábrica — passo de fumaça (e) na Task 4.

---

### Task 1: Abrir espaço no `App.jsx` (`useScreenPrefs`)

O `App.jsx` está com 298 linhas e a Task 4 precisa passar argumentos novos. A revisão final da entrega 0 indicou este corte.

**Files:**
- Create: `src/projects/logistica/app/useScreenPrefs.js`
- Modify: `src/projects/logistica/app/App.jsx` (o estado de ajuda, lista, dia/noite e camadas, hoje perto das linhas 69–80 e 135–138)

**Interfaces:**
- Produces: `useScreenPrefs() → { …os mesmos estados e setters de hoje, com os mesmos nomes }`.

- [ ] **Step 1:** Mover esse estado e os efeitos dele para `useScreenPrefs`, sem mudar nomes nem comportamento (inclusive o `try/catch` do `localStorage` da ajuda).
- [ ] **Step 2:** `npm test` passando (89) e `npx vite build` sem erro. `app/App.jsx` com no máximo 280 linhas.
- [ ] **Step 3: Fumaça:** abrir e fechar a ajuda "?" (some depois de vista, também após recarregar), alternar dia/noite, mostrar e ocultar camadas, abrir e fechar a lista.
- [ ] **Step 4:** Commit local `refactor: extrai useScreenPrefs do App`.

### Task 2: Domínio da fábrica (puro)

**Files:**
- Create: `src/projects/logistica/domain/factory/factory.js`, `factory.test.js`, `backup.js`, `backup.test.js`
- Modify: `src/projects/logistica/domain/hangar/layout.js` (extrair `normalizeLayout` e exportar `initialLayout`; `loadLayout` sai daqui na Task 3), `src/projects/logistica/domain/constants.js` (adicionar `FACTORY_KEY = "logistica-fabrica-v2"`; `KEY` continua sendo a chave v1)

**Interfaces:**
- Produces, em `domain/hangar/layout.js`:
  - `initialLayout` (o `initial` de hoje)
  - `normalizeLayout(raw: object) → layout`: o corpo atual de `loadLayout` depois do `JSON.parse`, isto é, completar as caixas, `areas`/`paths` padrão e `sanitizeHall`.
- Produces, em `domain/factory/factory.js`:
  - `makeHangar(layout, { id = "H-01", name = "Hangar 1", x = 0, z = 0, rotation = 0 } = {}) → building`. `content` recebe tudo do layout exceto `hall`; `width`/`depth` vêm de `sanitizeHall(layout.hall)`.
  - `layoutOf(building) → { ...building.content, hall: { width, depth } }`
  - `makeFactory(buildings) → factory`
  - `migrateV1(rawLayoutV1) → factory`, igual a `makeFactory([makeHangar(normalizeLayout(raw))])`
  - `withLayout(factory, id, layout) → factory`: devolve uma fábrica nova, com o prédio `id` atualizado (conteúdo e tamanho) e os demais intactos. Lança erro se o `id` não existir.
  - `sanitizeFactory(raw) → factory | null`: exige `version === 2`, `buildings` não vazio e cada prédio com `id` string e `content` com `kanbans`/`areas`/`paths` em lista. O `content` de cada prédio passa por `normalizeLayout` e os demais campos ganham os padrões da conversão quando faltam.
- Produces, em `domain/factory/backup.js`:
  - `makeBackup(factory, now: Date) → { format: "logistica-fabrica", version: 2, exportedAt, factory }`
  - `readBackup(parsedJson) → factory | null`: aceita só o v2 (`format: "logistica-fabrica"`, `version: 2`, via `sanitizeFactory`). Dentro de cada prédio vale a validação de kanbans de hoje em `useHangarActions.importBackup` (`id`/`name` string, `x`/`z` finitos, 60 caixas, `rotation` → `Number(...) || 0`). Qualquer outra coisa, inclusive backup antigo, devolve `null`.

- [ ] **Step 1: Write the failing tests**

```js
// factory.test.js
test("v1 vira H-01 com os padrões da conversão", () => {
  const f = migrateV1({ ...initialLayout, hall: { width: 60, depth: 44 } });
  assert.equal(f.version, 2);
  assert.deepEqual(f.site, { ground: "grass" });
  const [h] = f.buildings;
  assert.deepEqual([h.id, h.type, h.name, h.x, h.z, h.rotation, h.width, h.depth, h.docks, h.model], ["H-01", "hangar", "Hangar 1", 0, 0, 0, 60, 44, 2, null]);
  assert.deepEqual(h.gates, { start: true, end: true });
  assert.equal(h.content.kanbans.length, 3);
  assert.equal("hall" in h.content, false);
});
test("layoutOf(makeHangar(l)) devolve o mesmo layout, inclusive campos desconhecidos", () => {
  const l = { ...normalizeLayout(initialLayout), extra: { futuro: 1 } };
  assert.deepEqual(layoutOf(makeHangar(l)), l);
});
test("withLayout troca só o prédio pedido e não muda o original", () => {
  const f = makeFactory([makeHangar(initialLayout), makeHangar(initialLayout, { id: "H-02", name: "B" })]);
  const g = withLayout(f, "H-02", { ...initialLayout, kanbans: [], hall: { width: 80, depth: 50 } });
  assert.equal(g.buildings[0], f.buildings[0]);
  assert.deepEqual([g.buildings[1].content.kanbans.length, g.buildings[1].width, g.buildings[1].depth], [0, 80, 50]);
  assert.equal(f.buildings[1].content.kanbans.length, 3);
  assert.throws(() => withLayout(f, "H-09", initialLayout));
});
test("sanitizeFactory recusa formato errado e completa campos que faltam", () => {
  assert.equal(sanitizeFactory(null), null);
  assert.equal(sanitizeFactory({ version: 1, buildings: [] }), null);
  assert.equal(sanitizeFactory({ version: 2, buildings: [] }), null);
  assert.equal(sanitizeFactory({ version: 2, buildings: [{ id: "H-01", content: { kanbans: "x", areas: [], paths: [] } }] }), null);
  const f = sanitizeFactory({ version: 2, buildings: [{ id: "H-01", content: { kanbans: [], areas: [], paths: [] } }] });
  assert.deepEqual([f.buildings[0].type, f.buildings[0].docks, f.buildings[0].gates.start], ["hangar", 2, true]);
});
```

```js
// backup.test.js
test("backup novo vai e volta igual", () => {
  const f = migrateV1(initialLayout);
  const b = makeBackup(f, new Date("2026-12-01T12:00:00Z"));
  assert.deepEqual([b.format, b.version, b.exportedAt], ["logistica-fabrica", 2, "2026-12-01T12:00:00.000Z"]);
  assert.deepEqual(readBackup(JSON.parse(JSON.stringify(b))), sanitizeFactory(JSON.parse(JSON.stringify(f))));
});
test("arquivo inválido ou de formato antigo devolve null", () => {
  assert.equal(readBackup({}), null);
  assert.equal(readBackup({ format: "hangar-logistica", version: 1, layout: JSON.parse(JSON.stringify(normalizeLayout(initialLayout))) }), null);
  const bad = makeBackup(migrateV1(initialLayout), new Date());
  bad.factory.buildings[0].content.kanbans[0].slots = [];
  assert.equal(readBackup(JSON.parse(JSON.stringify(bad))), null);
});
```

- [ ] **Step 2:** `node --test src/projects/logistica/domain/factory/` → FAIL (módulos não existem).
- [ ] **Step 3:** Implementar em `factory.js` e `backup.js`, e a extração em `layout.js`.
- [ ] **Step 4:** `npm test` → todos passando (89 + 6); `architecture.test.js` passando.
- [ ] **Step 5:** Commit local `feat: domínio da fábrica (lista de prédios, conversão e backup)`.

### Task 3: Gravação da fábrica

**Files:**
- Create: `src/projects/logistica/app/factoryStorage.js`, `src/projects/logistica/app/factoryStorage.test.js`
- Modify: `src/projects/logistica/domain/hangar/layout.js` (remover `loadLayout`; nenhum outro arquivo deve continuar usando)

**Interfaces:**
- Consumes: `migrateV1`, `sanitizeFactory` (Task 2); `KEY`, `FACTORY_KEY`; `initialLayout`.
- Produces:
  - `STORAGE_WARN_CHARS = 4_000_000`
  - `loadFactory(storage) → { factory, source: "v2" | "v1" | "new" }`. Lê o v2. Se ele faltar ou for inválido, tenta o v1 convertido com `migrateV1` e, por último, `migrateV1(initialLayout)`. Nunca lança erro.
  - `saveFactory(factory, storage) → { ok: true, chars } | { ok: false, error: "quota" | "unknown" }`. Grava só em `FACTORY_KEY` e nunca lança erro.

- [ ] **Step 1: Write the failing tests** (com um `storage` falso: `{ getItem, setItem, removeItem }` sobre um `Map`)

```js
test("sem nada salvo: fábrica nova com o hangar de exemplo", () => { /* source "new", buildings[0].id "H-01", 3 kanbans */ });
test("só v1 salvo: converte em H-01", () => { /* source "v1"; buildings[0].content tem os kanbans do v1 */ });
test("v2 salvo tem prioridade sobre v1", () => { /* source "v2" */ });
test("v2 corrompido não quebra", () => { /* FACTORY_KEY = "{quebrado" e sem v1 → source "new"; com v1 → source "v1" */ });
test("saveFactory grava em FACTORY_KEY e devolve o tamanho", () => { /* ok true, chars === JSON.stringify(f).length */ });
test("armazenamento cheio não lança erro", () => { /* setItem lança DOMException("x", "QuotaExceededError") → { ok: false, error: "quota" } */ });
```

- [ ] **Step 2:** `node --test src/projects/logistica/app/factoryStorage.test.js` → FAIL.
- [ ] **Step 3:** Implementar `factoryStorage.js`.
- [ ] **Step 4:** `npm test` → todos passando.
- [ ] **Step 5:** Commit local `feat: gravação da fábrica com conversão do v1`.

### Task 4: Ligar a fábrica ao app

**Files:**
- Modify: `src/projects/logistica/app/useLayoutStore.js`, `src/projects/logistica/app/useHangarActions.js` (backup), `src/projects/logistica/app/App.jsx` (repassar o que mudou)

**Interfaces:**
- Consumes: `loadFactory`, `saveFactory`, `STORAGE_WARN_CHARS` (Task 3); `layoutOf`, `withLayout`, `migrateV1` (Task 2); `makeBackup`, `readBackup` (Task 2).
- Produces:
  - `useLayoutStore({ devData, setNotice }) → { layout, setLayout, layoutNowRef, stepHistory, canUndo, canRedo, factory, activeId, replaceFactory(factory) }`
    - `layout`/`setLayout` continuam sendo o hangar ativo, com `setLayout` aceitando valor ou função, como hoje.
    - O histórico continua guardando layouts do hangar ativo.
    - `activeId` é o `id` do primeiro prédio.
    - `factory` é `withLayout(base, activeId, layout)`, recalculado quando `layout` muda.
    - `replaceFactory(f)` troca a base e chama `setLayout(layoutOf(f.buildings[0]))`. A restauração entra no histórico, como hoje.
    - Com `devData`, a base é `migrateV1(devData.layout)` e nada é gravado.
  - Gravação: mesmos gatilhos de hoje (atraso de 400 ms, `pagehide`, desmontagem), agora com `saveFactory(factory, localStorage)`.
    - Se `ok` vier falso com `"quota"`: aviso "Não foi possível salvar: o armazenamento do navegador está cheio. Exporte um backup."
    - Se `chars ≥ STORAGE_WARN_CHARS`: aviso, no máximo uma vez por sessão, "O armazenamento do navegador está quase cheio (X MB de cerca de 5 MB). Exporte um backup.", com X em uma casa decimal.
  - Backup:
    - `exportBackup` passa a gravar `makeBackup(factory, new Date())` no arquivo `backup-fabrica-AAAA-MM-DD.json`, com o aviso "Backup da fábrica exportado."
    - `importBackup` usa `readBackup` e `replaceFactory`, mantendo os efeitos de hoje (`viewRef.current = { reset: true }`, limpar seleção e kanban inspecionado, as mesmas mensagens de sucesso e erro).

- [ ] **Step 1:** Ligar `useLayoutStore` e o backup como descrito. `App.jsx` só repassa `factory` e `replaceFactory` para `useHangarActions`.
- [ ] **Step 2:** `npm test` e `npx vite build` passando; `App.jsx` com no máximo 300 linhas.
- [ ] **Step 3: Fumaça no navegador:**
  - (a) Navegador limpo: abre o hangar de exemplo, mexe num kanban e recarrega; a mudança fica, gravada em `logistica-fabrica-v2`.
  - (b) Só v1 no `localStorage`, usando o texto de `JSON.stringify(normalizeLayout(initialLayout))` com um kanban renomeado: abre o hangar com o nome trocado e, depois de 1 s, existe `logistica-fabrica-v2`.
  - (c) Exportar backup e restaurar o mesmo arquivo; tentar restaurar um backup antigo mostra a mensagem de erro e não muda nada.
  - (d) `?data=worst`: nenhuma das duas chaves muda.
  - (e) Ctrl+Z e Ctrl+Y funcionando como antes; arrastar, renomear e editar uma caixa continuam funcionando, o que cobre `setLayout` com função.
  - (f) Simular o armazenamento cheio, sobrescrevendo `Storage.prototype.setItem` no console para lançar `QuotaExceededError`: o aviso aparece e o app continua.
  - Nenhum erro no console além do 404 conhecido do favicon.
- [ ] **Step 4:** Commit local `feat: app grava e restaura a fábrica (H-01)`.

### Task 5: Revisão final e entrega

- [ ] **Step 1:** `npm test`, `npx vite build` e o roteiro da Task 4 de novo.
- [ ] **Step 2:** Copiar para a pasta do Wel, em CRLF, todos os arquivos alterados e criados desde `origin/main` (`git diff --name-only origin/main`), sem nada a apagar. Commit sugerido: `feat: dados da fábrica em lista de prédios (entrega 1)`.
- [ ] **Step 3:** Avisar o Wel: na primeira abertura, os dados dele viram H-01. Backups novos têm outro nome de arquivo, e os antigos deixam de ser aceitos.
