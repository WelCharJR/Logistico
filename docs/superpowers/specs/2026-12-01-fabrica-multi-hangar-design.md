# Fábrica com vários hangares — design

Data: 2026-12-01 · Projeto: Logistico (WelCharJR/Logistico) · Status: aguardando aprovação do Wel

## Intenção

Hoje o Logistico é um único hangar 3D com kanbans, estações e caminhos. O Wel quer transformá-lo num
modelo de uma fábrica de aviões de verdade: vários hangares espalhados num terreno, cada um editável
(posição, giro, tamanho, portões, docas), e no futuro outros prédios, ruas e pavimentos. Localizar
material continua sendo o uso principal.

O desempenho decide a arquitetura. Um hangar com 120 kanbans já chegou ao limite antes das
otimizações (hoje cerca de 3,1 mil chamadas de desenho). Vários hangares abertos ao mesmo tempo não
cabem. Por isso, só o hangar onde o usuário está tem interior. Os outros são só a casca do prédio.

## Objetivos

- Pátio com vários hangares: criar, mover, girar, redimensionar, renomear e apagar.
- Cada hangar com portões (nenhum, uma ponta ou as duas) e docas (0 a 2) configuráveis.
- Entrar num hangar com a câmera voando pelo portão e sair de volta para o pátio, num mundo só.
- Busca em todos os hangares; escolher um resultado entra no hangar certo e voa até a caixa.
- Dados atuais preservados como Hangar 1, sem perda.
- Estrutura pronta para outros tipos de prédio e para ruas e pavimentos, sem implementá-los agora.
- Espaço para modelos 3D (GLB) em tudo, com o desenho em código de hoje como alternativa.
- Código reorganizado por responsabilidade antes de começar, para facilitar as revisões.

## Fora do escopo agora

- Outros prédios (almoxarifado e similares), ruas, pavimentos e taxiway.
- Rota de GPS entre hangares.
- Ver o interior dos hangares estando no pátio (nem raio-X).
- Arrastar um kanban de um hangar para outro (no lugar disso, a ação "Mover para o hangar…").
- Trocar o armazenamento por IndexedDB (só o aviso de espaço, ver Riscos).

## O que seria fracasso mesmo funcionando

- O pátio com 10 hangares ficar mais pesado que um hangar sozinho é hoje.
- Entrar num hangar travar a tela por mais de meio segundo.
- Perder ou embaralhar dados de quem já usa a versão de hangar único.
- A reorganização mudar qualquer comportamento.
- Um modelo de IA mal tratado (gigante, torto ou no tamanho errado) quebrar a cena: o carregador
  precisa encaixá-lo ou cair para o desenho em código.

## Restrições

- React 18, Vite 5, Three.js 0.187, lucide-react. Nada novo no app. O tratamento de modelos usa
  `npx @gltf-transform/cli` num script fora do app.
- Testes com `node --test`. Os 78 testes atuais continuam passando em todas as entregas.
- Gravação no localStorage (limite de cerca de 5 MB).
- Interface em português e com o padrão visual da tela limpa (unslop de 2026-12-01): etiqueta
  amarela mono para códigos, pesos 400 a 600, sem caixa alta.
- O Wel faz commit e push sozinho. Os arquivos chegam à máquina dele em CRLF.

## Abordagens consideradas

| | Como funciona | A favor | Contra |
|---|---|---|---|
| A. Mapa 3D separado | Pátio é uma cena; entrar troca para a cena do hangar | Simples e leve | Troca de tela seca; menos "fábrica real" |
| B. Mapa 2D (SVG) | Planta vista de cima | O mais rápido de fazer | Quebra o visual 3D |
| **C. Um mundo só (escolhida)** | Pátio e hangares no mesmo mundo; só o hangar ativo tem interior | Transição contínua e sensação de fábrica real | Mais trabalho; exige disciplina de desempenho |

O Wel escolheu a C. O desempenho fica garantido por quatro coisas: casca fundida para os hangares de
fora, interior montado só no hangar ativo, montagem distribuída durante o voo da câmera e sombra
presa ao hangar ativo.

## Decisões

### Dados

```js
factory = {
  version: 2,
  site: { ground: "grass" },            // futuro: ruas e pavimentos entram como prédios de outro tipo
  buildings: [
    {
      id: "H-01",                         // código mostrado na etiqueta amarela
      type: "hangar",                     // futuro: "warehouse", "road", "pavement"…
      name: "Montagem final KC-390",
      x: 0, z: 0, rotation: 0,            // graus; centro do prédio no terreno
      width: 60, depth: 44,               // mesmas regras de hoje (sanitizeHall)
      gates: { start: true, end: true },  // portões nas pontas (eixo do comprimento)
      docks: 2,                           // 0, 1 ou 2 docas na parede do fundo
      model: null,                        // opcional: chave do catálogo de modelos
      content: { kanbans: [], areas: [], paths: [] },
    },
  ],
}
```

- Kanbans, áreas e caminhos guardam coordenadas **locais do hangar**, no mesmo sistema de hoje
  (centro do hangar na origem). Mover ou girar o hangar leva o conteúdo junto.
- Os códigos dos kanbans são únicos **dentro do hangar**. Fora dele, a referência é `H-02 · K-01`.
- Nova chave de gravação `logistica-fabrica-v2`. Na primeira carga sem ela, os dados de
  `logistica-hangar-v1` viram o H-01 (nome "Hangar 1", portões nas duas pontas, 2 docas). A chave v1
  não é apagada, para servir de rede de segurança.
- O backup exporta a fábrica inteira. Restaurar um backup antigo, de hangar único, converte do mesmo
  jeito (substituído pela atualização de 2026-12-01: backups antigos não são aceitos).
- Desfazer e refazer: um histórico por hangar e outro para o pátio (criar, mover, girar,
  redimensionar, configurar e apagar prédio).

### Pátio

- Chão de gramado, com uma laje de concreto sob cada hangar.
- O terreno cresce para caber todos os prédios, com folga.
- Hangares encaixam numa grade de 1 m e giram de 90 em 90 graus. Com Shift, giro livre.
- Hangares não se sobrepõem e mantêm uma folga mínima entre eles; o valor fica com o construtor. A
  colisão usa retângulos orientados.
- Selecionar um hangar abre um card com nome, código, tamanho, portões, docas e botões "Entrar" e
  "Apagar" (segurar 2 s, como hoje).
- O tamanho do hangar não diminui abaixo do que já está montado dentro dele (regra atual,
  `minHallFor`).
- Acima de cada hangar, um selo com o nome e os alertas de estoque daquele hangar.
- Sai do pátio a rua com o caminhão passando. A doca com caminhão continua como enfeite do hangar.

### Hangar (casca e interior)

- **Casca** (sempre montada): paredes, telhado, portões, docas, porta de pessoal e letreiro, fundidos
  em poucas peças.
- **Interior** (só no hangar ativo): o que existe hoje em `useHangarScene`, com piso, marcações,
  kanbans, estações, áreas, caminhos, enfeites e operadores.
- Portões nas pontas conforme `gates`, com a largura de hoje (`hangarDoorWidth`). Docas conforme
  `docks`, na parede do fundo. Porta de pessoal na frente.
- Dentro do hangar ativo valem o corte das paredes de hoje e o telhado escondido.

### Entrar e sair

- **Formas de entrar:** duplo clique na casca, botão "Entrar" no card, resultado de busca e link
  `?hangar=H-02`.
- **Ao entrar:**
  - a câmera voa até o portão mais próximo e depois para a vista do interior;
  - durante o voo, o telhado desse hangar esmaece e o interior é montado aos poucos, com orçamento
    de tempo por quadro;
  - a sombra passa a cobrir só esse hangar.
- **Sair:** botão "Voltar ao pátio" na barra de cima, mostrando o caminho "Fábrica › H-01 Nome".
  O interior é liberado da memória e fica guardado em cache apenas o último hangar visitado.
- **Cliques e arrasto:**
  - no pátio, só valem sobre as cascas;
  - dentro do hangar, valem como hoje;
  - dentro do hangar, as outras cascas só respondem a duplo clique, que entra nelas.

### Busca

- Procura em todos os hangares; cada resultado mostra `H-02 · K-01 · código`.
- Escolher um resultado entra no hangar (se for outro) e voa até a caixa, como hoje.
- Os grupos da gaveta de materiais também mostram o hangar de cada caixa.

### Demonstração, dados de teste e celular

- Demonstração (portfólio): dois hangares, "Montagem final KC-390" e "Montagem Super Tucano", com o
  conteúdo de hoje dividido entre eles.
- A chave de desenvolvimento ganha a opção "Fábrica", com 10 hangares e kanbans espalhados, usada
  para medir as metas de desempenho. As opções atuais continuam valendo dentro de um hangar.
- No celular valem as regras de hoje: a cena no topo e os cards empilhados embaixo. No pátio, o card
  do hangar selecionado ocupa o lugar do card de detalhe.

### Modelos 3D (entrega 4)

- Catálogo `scene/models/catalog.js` ligando cada tipo a um GLB opcional:
  `{ url, size: [comprimento, largura, altura] em metros, rotationY }`. Os tipos cobrem hangar,
  KC-390, Super Tucano, cada estação, empilhadeira, caminhão, palete e operador.
- O carregador encaixa o modelo nas medidas reais: escala, assenta no chão e centraliza. Se não
  houver modelo ou ele falhar, usa o desenho em código.
- Os modelos são carregados quando necessários (no pátio, só os dos prédios) e ficam em cache.
- Orçamento por tipo: prédio 50 mil triângulos, aeronave 300 mil, estação ou veículo 20 mil. Em
  desenvolvimento, aparece um aviso no console quando um modelo passa do limite.
- Estantes e caixas dos kanbans ficam sempre em código, por causa das centenas de cópias.
- Script `scripts/optimize-model.mjs` que roda o gltf-transform (simplificar, comprimir, redimensionar
  texturas) antes de colocar o arquivo em `public/models/`.

### Organização do código (entrega 0)

```
src/projects/logistica/
  app/          App (casca e troca pátio ↔ hangar), estado, gravação e backup
  domain/       regras puras, sem React nem Three, todas com teste
    factory/  hangar/  stock/  search/  history/  stations/
  scene/
    core/  site/  hangar/  motion/  nav/  models/
  ui/
    shell/  site/  hangar/  inventory/  common/
  styles/       tokens.css + um arquivo por região da tela
  dev/          dados de teste, pior caso, chave de desenvolvimento
```

- Cada arquivo tem uma responsabilidade, com teto de cerca de 300 linhas.
- As importações só descem: `ui` → `scene` → `domain`. `domain` não importa React nem Three.
- O teste fica ao lado do arquivo.
- Feita por um script `scripts/reorganize.mjs` que roda `git mv` (preserva o histórico) e reescreve
  as importações. É testado aqui e o Wel roda uma vez na máquina dele.
- Em duas etapas, cada uma com os testes passando e a tela igual:
  - **0a:** mudar os arquivos de lugar e dividir o CSS;
  - **0b:** dividir `useHangarScene` (montagem, interação, laço de desenho, sincronização) e `App`
    (hooks de estado, busca, teclado e gravação).

## Entregas

| # | Entrega | Pronta quando |
|---|---|---|
| 0 | Reorganização (0a e 0b) | Mesmos testes passando, tela idêntica e nenhum arquivo acima de cerca de 300 linhas, exceto os justificados |
| 1 | Dados em lista de prédios e conversão | Dados v1 abrem como H-01 sem diferença visível; backup novo funciona (antigo recusado, ver atualização de 2026-12-01) |
| 2 | Pátio com hangares editáveis | Criar, mover, girar, redimensionar e configurar hangares; 10 hangares em até 300 chamadas de desenho |
| 3 | Entrar e sair; busca entre hangares | Voo de entrada sem quadro acima de 50 ms nos dados "Muitos"; busca leva ao hangar certo; `?hangar=` funciona |
| 4 | Catálogo de modelos e carregador | Um GLB de teste encaixado na medida certa; falha cai para o desenho em código; aviso de orçamento |

A entrega 4 depende só da 1 e pode vir antes da 2 ou da 3, conforme os modelos ficarem prontos.

## Metas de desempenho e como medir

Medido com `window.__hangar.stats()` (só em desenvolvimento) e com o Chrome swiftshader nos dados de
teste:

| Situação | Meta |
|---|---|
| Pátio com 10 hangares | até 300 chamadas de desenho e até 500 mil triângulos |
| Dentro de um hangar | igual a hoje (cerca de 3,1 mil chamadas com 120 kanbans) |
| Entrada no hangar com 120 kanbans | nenhum quadro acima de 50 ms durante o voo |
| Gaveta ou modal aberto | 0 quadros desenhados, como hoje |

## Riscos

- **Conversão de dados:** é o ponto onde se perde informação. A chave v1 é mantida e a conversão
  tem testes com os dados de demonstração, com o pior caso e com um backup antigo.
- **Engasgo ao entrar:** montar 120 kanbans leva tempo. A montagem é distribuída por quadros. Se não
  bastar, as estantes aparecem primeiro na versão distante e depois ganham detalhe.
- **Espaço no localStorage:** muitos hangares cheios podem passar de 5 MB. Na entrega 1 entra a
  medição do tamanho gravado, com aviso a partir de 4 MB. A troca para IndexedDB fica para depois.
- **Reorganização na máquina do Wel:** o script só roda com a árvore do git limpa e mostra o que vai
  fazer antes de fazer.
- **Arquivos grandes de hoje:** dividir `useHangarScene` mexe no laço de desenho. Por isso a 0b é
  uma etapa própria, conferida no navegador.

## O que fica com quem implementar

- A folga mínima entre hangares e o tamanho da margem do terreno.
- O orçamento de tempo por quadro na montagem do interior.
- O desenho exato da casca (telhado, cor do gramado e da laje) e do selo flutuante, dentro do padrão
  visual atual.
- A divisão fina dos arquivos dentro de cada pasta, respeitando as regras acima.
- O texto dos botões e avisos novos, no tom da interface atual.

## Atualização de 2026-12-01 (Wel)

Os dados atuais não precisam ser preservados. A entrega 1 converte os dados atuais em H-01 por
conveniência, mas sem cópia de segurança, sem proteger a chave antiga e sem aceitar backups antigos.
Os riscos de "Conversão de dados" e o objetivo "Dados atuais preservados" ficam reduzidos a isso.

## Decisões tomadas por mim (Claude), para o Wel conferir

- Códigos de kanban únicos dentro do hangar, e não na fábrica toda.
- Chave v1 mantida após a conversão.
- Portões configurados por ponta (`start`/`end`), e não por parede; o giro do hangar resolve a
  orientação.
- A rua com o caminhão passando sai; o pátio fica só com gramado.
- Hangar sem portão é permitido: a entrada da câmera usa a porta de pessoal.
- A entrega 0 é dividida em duas etapas (0a e 0b).

## Para depois das entregas 3 e 4 (pedido do Wel, 2026-12-01)

- A fábrica padrão (primeira abertura) passa a ser a planta do site de Gavião Peixoto, montada a partir
  da imagem de satélite pública: prédios em escala e posição aproximadas, pista, taxiway, ruas internas,
  rotatória e estacionamento. Tudo continua editável, com um botão para restaurar a planta padrão.
- Exige os itens adiados: outros tipos de prédio (refeitório, bombeiros, auditório, centro de serviços),
  ruas, pavimentos e pista. Opcional: imagem de referência no chão para traçar plantas.
- Propósito: demonstração para propor a mudança completa dos sistemas logísticos; usa só informação
  pública. Pergunta em aberto, a retomar: o que a demonstração precisa mostrar de logística entre os
  prédios (fluxo de material, rotas, tempos ou só a visão geral).
