# Entrega 4, etapa 1: catálogo de modelos, novos prédios e terreno

Continuação de `2026-12-01-fabrica-multi-hangar-design.md` (seção "Modelos 3D (entrega 4)" e "Para depois
das entregas 3 e 4"). A entrega 4 foi dividida em duas etapas a pedido do Wel:

1. **Esta etapa:** catálogo e carregador de modelos 3D, outros tipos de prédio e peças de terreno
   (ruas, pista, taxiway, pavimento e estacionamento), tudo editável no pátio.
2. **Etapa 2 (outro design):** a planta de Gavião Peixoto como fábrica padrão, com "restaurar planta
   padrão". As perguntas sobre o que é cada lugar da imagem ficam para lá.

## Por quê

O Logistico é uma demonstração, com informação pública, para propor a mudança completa dos sistemas
logísticos de uma fábrica de aviões (KC-390 e Super Tucano). A planta real tem mais que hangares:
refeitório, bombeiros, auditório, centro de serviços, pista, ruas e rotatória. Esta etapa dá ao pátio as
peças para montar essa planta e prepara a troca do desenho em código por modelos 3D, que o Wel vai gerar
depois com uma IA 3D open source.

## Objetivos

- Catálogo de modelos ligando cada tipo a um GLB opcional, com carregador que encaixa o modelo nas
  medidas reais e cai para o desenho em código quando não há modelo ou ele falha.
- Novos tipos de prédio no pátio, desenhados em código enquanto não há modelo.
- Peças de terreno no pátio: ruas como linhas com largura (com anel para rotatória) e pista, taxiway,
  pavimento e estacionamento como retângulos.
- Tudo editável no pátio e coberto pelo desfazer do pátio e pelo backup.
- Script para otimizar modelos antes de colocá-los em `public/models/`.

## Fora do escopo

- A planta de Gavião Peixoto (etapa 2).
- Fluxos de logística entre prédios (rotas, veículos andando, tempos). Decisão do Wel: por agora a
  planta fica parada.
- Modelos 3D reais. Só modelos de teste gerados por script.
- Interior para prédios que não são hangar.
- Cruzamento automático de ruas, relevo do terreno.

## O que não pode acontecer

- O pátio ficar visivelmente mais pesado. Com as peças novas da demonstração de teste, o pátio de 10
  hangares pode ganhar no máximo 20 chamadas de desenho.
- Um modelo mal feito (gigante, torto, fora do centro, quebrado) quebrar a cena.
- Perder dados de quem já tem uma fábrica salva (versão 2 sem os campos novos).
- As caixas dos kanbans deixarem de ser azuis (padrão da empresa). Estantes e caixas continuam em código.

## Restrições

- React 18, Vite 5, Three.js 0.187, lucide-react. Nenhuma dependência nova no app. O `GLTFLoader` vem de
  `three/examples/jsm` (já faz parte do three). O gltf-transform roda com `npx @gltf-transform/cli` só no
  script, fora do app.
- Camadas app → ui → scene → domain; domain sem React, Three ou lucide; teto de 300 linhas por arquivo
  que não é teste (`architecture.test.js`). Testes com `node --test`; os 174 atuais continuam passando.
- Interface em português, sem exclamação, no padrão visual atual.
- Entrega por cópia em CRLF para a pasta do Wel; ele commita.

## Abordagens consideradas (terreno)

- **A. Tudo como retângulo:** reaproveita o arrastar/girar do pátio, mas ruas curvas e rotatória ficam
  feias. A planta real tem várias.
- **B. Tudo como linha com largura:** serve para ruas, mas pista e pátio de aeronaves ponto a ponto são
  desajeitados.
- **C. Misto (escolhida pelo Wel):** ruas como linhas com largura desenhadas ponto a ponto, com opção de
  fechar em anel (rotatória); pista, taxiway, pavimento e estacionamento como retângulos que se arrastam e
  giram como os hangares.

## Design

### Dados

A fábrica continua `version: 2`; os campos novos são opcionais e uma fábrica antiga carrega igual.

- `buildings[].type`: `"hangar"` (como hoje) ou um tipo novo: `"refeitorio"`, `"bombeiros"`,
  `"auditorio"`, `"servicos"`, `"escritorio"`, `"predio"` (genérico). Tipo desconhecido vira `"predio"`.
- Prédio que não é hangar: `{ id, type, name, x, z, rotation, width, depth, height, model }`, sem
  `content`, `gates` ou `docks`. Ids `P-01`, `P-02`… (hangares seguem `H-NN`).
- `building.model`: chave do catálogo que substitui o modelo padrão do tipo; `null` usa o padrão do tipo.
- `site.surfaces`: lista de peças de terreno, ids `S-01`, `S-02`…
  - Rua: `{ id, kind: "road", width, points: [[x, z], …], closed }`. Pelo menos 2 pontos; `closed`
    exige pelo menos 3.
  - Retângulo: `{ id, kind: "runway" | "taxiway" | "pavement" | "parking", x, z, rotation, width, depth }`.
- O sanitize descarta peças inválidas e conta como hoje faz com prédios.

### Regras do pátio

- A colisão (6 m livres em volta) continua só entre prédios, de todos os tipos.
- Peças de terreno não colidem com nada e ficam por baixo dos prédios. Ordem de cima para baixo: prédio,
  rua, pista/taxiway, pavimento/estacionamento, grama. Diferença de altura pequena para não piscar.
- `siteBounds` passa a incluir as peças de terreno.
- A regra "a fábrica precisa de pelo menos um hangar" continua: não dá para apagar o último hangar, mas
  outros prédios podem ser apagados livremente.
- Desfazer do pátio e backup cobrem prédios novos e terreno.

### Edição no pátio

- Adicionar prédio: escolha do tipo (hangar ou um dos novos). O novo prédio aparece num lugar livre, como
  o "+ Hangar" de hoje. Tamanhos iniciais por tipo ficam a critério do construtor.
- Adicionar retângulo de terreno: escolha entre pista, taxiway, pavimento e estacionamento.
- Ferramenta de rua: clicar ponto a ponto; terminar com duplo clique ou Enter; Esc cancela; opção de
  fechar em anel. Largura ajustável no cartão.
- Selecionar qualquer peça mostra o cartão dela (nome/tipo, medidas, girar, apagar). Prédio que não é
  hangar não tem "Entrar". Rua mínima: mover inteira, mudar largura, apagar; arrastar pontos é desejável
  se sair barato reaproveitando a ferramenta de caminho do hangar.
- A busca e a gaveta de materiais ignoram prédios sem conteúdo.

### Desenho em código

- Cada tipo novo tem uma casca própria, discreta, distinguível pela forma e cor, no mesmo estilo da casca
  de hangar (malhas fundidas, cores por vértice). Rótulo com o nome, como os hangares.
- Terreno desenhado em poucas malhas fundidas por tipo de peça (rua com faixa central, pista com
  marcações simples), para caber no orçamento de chamadas de desenho.

### Catálogo e carregador

- `scene/models/catalog.js`: cada tipo → `{ url, size: [comprimento, largura, altura] (m), rotationY }` ou
  `url: null`. Tipos: hangar, os prédios novos, KC-390, Super Tucano, cada estação, empilhadeira, caminhão,
  palete, operador. Hoje todos com `url: null`.
- O cálculo de encaixe (escala, assentar no chão, centralizar a partir da caixa envolvente) é uma função
  pura em domain, sobre números, com testes.
- O carregador em scene usa o `GLTFLoader`, aplica o encaixe, guarda em cache por url e, se falhar, usa o
  desenho em código sem erro na tela (aviso no console).
- Carregado só quando necessário: no pátio, só os modelos dos prédios; dentro do hangar, os do interior.
- Orçamento de triângulos: prédio 50 mil, aeronave 300 mil, estação ou veículo 20 mil. Em
  desenvolvimento, aviso no console quando um modelo passa do limite.
- Onde o modelo entra nesta etapa: nas cascas do pátio (todos os tipos) e nos objetos do interior que hoje
  são desenhados em código e têm tipo no catálogo.

### Modelos de teste e script

- Script que gera GLBs de teste propositalmente ruins: um fora de escala, girado e fora do centro, e um
  corrompido. Um conjunto de dados de desenvolvimento (`?data=` novo) liga um tipo a esses modelos para
  provar o encaixe e a queda para o código.
- `scripts/optimize-model.mjs`: roda o gltf-transform (simplificar, comprimir, reduzir texturas) e grava em
  `public/models/`.
- Conjunto de dados de desenvolvimento com prédios de todos os tipos novos e terreno de todos os tipos,
  para medir o orçamento de desenho.

## Decisões tomadas na revisão do design (chamadas do Claude, o Wel pode corrigir)

- **Empilhamento e clique:** prédios podem ficar sobre qualquer peça de terreno e peças podem passar por
  baixo de prédios. O clique escolhe o prédio primeiro; depois rua; depois retângulos de terreno (o de
  cima na ordem de desenho). Rua é selecionada por distância à linha central menor que meia largura + 2 m.
- **Orçamento de desenho:** base = pátio `?data=factory` (10 hangares) na entrega 3. O conjunto de teste
  com um prédio de cada tipo novo e uma peça de cada tipo de terreno pode somar no máximo +20 chamadas.
  Rótulos contam. Na prática: uma malha fundida por tipo de terreno e por tipo de prédio.
- **Camadas:** alturas fixas pequenas (grama -0,02; pavimento/estacionamento 0,00; pista/taxiway 0,01;
  rua 0,02; marcações +0,005) com `polygonOffset` se ainda piscar. Terreno recebe sombra, não projeta.
  Prédios continuam onde estão (laje acima de 0,02).
- **Ruas:** juntas arredondadas nas curvas; anel fechado é o polígono que o usuário desenhou (com juntas
  arredondadas), e o meio fica grama. Sem cruzamento automático. Largura 4–30 m (padrão 8). Pontos na
  grade de 1 m. Rua não gira; move inteira por arraste. Arrastar pontos fica opcional.
- **Ferramenta de rua no pátio:** é um modo próprio do pátio. Enquanto ativa, o duplo clique termina a rua
  (não entra em hangar), Enter termina, Esc cancela o rascunho. A rua inteira é um passo no desfazer.
- **Retângulos de terreno:** gira como prédio (passo de 5° livre e R a 90°), grade de 1 m, medidas
  mínimas 4 m, máximas: pista 3500 × 60, demais 800 × 800. Padrões ficam com o construtor.
- **Dados e sanitize:** o construtor pode mudar `sanitizeFactory`, `readBackup` e `restoreSite` para
  aceitar `site.surfaces` e prédios sem `content`. `content`, `gates` e `docks` em prédio que não é hangar
  são descartados. Limite de 500 peças de terreno. Fábrica sem nenhum hangar é inválida ao carregar e ao
  importar backup (mesma regra do apagar).
- **Hangar presumido:** o construtor deve varrer tudo que supõe hangar (cartão, entrada/voo, nomes
  automáticos, busca, gaveta, `?hangar=`, cache) e tratar prédios sem conteúdo.
- **`building.model`:** qualquer chave do catálogo; sem interface de escolha nesta etapa, só dados e o
  conjunto de teste.
- **Encaixe:** escala uniforme pelo menor fator que faz a caixa caber em comprimento × largura × altura do
  catálogo/prédio (sem deformar); o comprimento do GLB é o eixo X depois de `rotationY`; o comprimento
  vira a largura (`width`) do prédio, a profundidade vira `depth`. Ao redimensionar o prédio, o modelo é
  reencaixado. Caixa vazia, NaN ou fator fora de 1e-4…1e4 = falha, cai para o código.
- **Carga assíncrona:** mostra a casca em código e troca pelo modelo quando chegar, sem piscar. Falha fica
  em cache (não tenta de novo na sessão). Geometria em cache é compartilhada; descartar só ao limpar o
  cache. Com modelo carregado, o orçamento de desenho não se aplica (depende do modelo).
- **Interior:** nesta etapa o catálogo lista os tipos do interior com `url: null`, mas a troca por modelo
  só é ligada nas cascas do pátio e na casca do hangar. A troca no interior fica para quando houver o
  primeiro modelo real.
- **Orçamento de triângulos:** contados no modelo carregado (antes do encaixe, que não muda a contagem);
  só aviso no console em desenvolvimento, o modelo é usado mesmo assim.
- **Testes:** o construtor pode atualizar testes existentes onde o comportamento muda de propósito. O
  `GLTFLoader` não entra nos testes de node; a função de encaixe pura em domain é testada.
- **GLBs de teste:** gerados por script num diretório de desenvolvimento ignorado pelo git
  (`public/models/_test/`), não vão para o build. O conjunto `?data=` de teste avisa no console se eles
  não existirem. `optimize-model.mjs` recebe entrada e saída (`node scripts/optimize-model.mjs entrada.glb
  saida.glb`) e chama o gltf-transform por `npx`; pode não rodar sem rede, e tudo bem.
- **Nomes:** prédios novos ganham nome automático pelo tipo ("Refeitório 1", "Prédio 2"…). Terreno não
  tem rótulo; o cartão mostra o tipo e o código. O construtor pode dividir `createSiteLayer`,
  `sitePointer` e `siteLabels` para caber no limite de 300 linhas.
- **Limites da câmera:** devem crescer com `siteBounds`, incluindo uma pista de 3500 m; a espiral de
  posição livre continua só para prédios.

## Para o construtor decidir

- Formas, cores e tamanhos iniciais de cada tipo novo, dentro do estilo atual.
- Como a escolha de tipo aparece na interface (menu, lista no cartão).
- Larguras padrão de rua e medidas iniciais dos retângulos de terreno.
- Se arrastar pontos de rua entra nesta etapa (desejável, não obrigatório).
- Nome do conjunto de dados de teste.
