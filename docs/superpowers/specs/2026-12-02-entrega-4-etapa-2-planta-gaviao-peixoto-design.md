# Entrega 4, etapa 2: planta de Gavião Peixoto como fábrica padrão

Continuação de `2026-12-02-entrega-4-etapa-1-modelos-e-terreno-design.md`. A etapa 1 deu ao pátio prédios
de vários tipos, terreno (ruas, pista, taxiway, pavimento, estacionamento) e o catálogo de modelos. Esta
etapa usa essas peças para montar a planta da unidade da Embraer em Gavião Peixoto e fazer dela a fábrica
que o app abre pela primeira vez, com um botão para voltar a ela.

## Por quê

O Logistico é uma demonstração, só com informação pública, para propor a mudança completa dos sistemas
logísticos da fábrica (KC-390 e Super Tucano). Abrir já na planta real, reconhecível para quem trabalha lá,
torna a proposta concreta. Por agora a planta fica parada: fluxos entre prédios ficam para depois (decisão
do Wel).

## Objetivos

- Uma fábrica padrão com os prédios, a pista, a taxiway, as ruas, a rotatória, o estacionamento e as
  plataformas de ônibus de Gavião Peixoto, em escala real e posição aproximada.
- Botão "Restaurar planta padrão" no pátio.
- Tipos novos que a planta precisa (prédios e terreno).
- Tudo continua editável como na etapa 1.

## Fora do escopo

- Fluxos de logística entre prédios, rotas, veículos andando.
- Imagem de referência no chão (abordagem B, ideia para depois).
- Dados do OpenStreetMap (abordagem C).
- Modelos 3D reais.
- Precisão de levantamento topográfico: o objetivo é reconhecível, não exato.

## O que não pode acontecer

- Imagens do Google Maps irem para o repositório ou para o app (direitos de imagem). Elas servem só como
  referência para medir, fora do repositório.
- Uma fábrica já salva no navegador ser trocada pela planta sem o usuário pedir.
- Restaurar a planta apagar o trabalho do usuário sem aviso.
- O pátio ficar pesado a ponto de travar a navegação (ver orçamento abaixo).
- As caixas dos kanbans deixarem de ser azuis.

## Restrições

As mesmas da etapa 1 (camadas, 300 linhas, `node --test`, português sem exclamação, padrão visual,
dependência nova só se realmente necessária, commits locais, entrega em CRLF). Os 239 testes atuais
continuam passando.

## Abordagens consideradas

- **A. Medir à mão pelas imagens (escolhida pelo Wel):** posições e tamanhos medidos nas imagens de
  satélite, com a pista (4.967 m × 45 m) como régua, gravados num arquivo de dados.
- **B. A + imagem de referência no chão:** ajuda a ajustar, mas a imagem não pode ir no projeto; mais
  interface. Fica para depois.
- **C. Dados do OpenStreetMap:** cobertura incerta e talvez sem acesso de rede no ambiente.

## Design

### Referências para medir (fora do repositório)

Imagens em `/home/claude/tools/gpx/`: `visao-geral.png` (Google Maps, visão geral),
`visao-geral-numerada.png` (mesma, com os números 1–21), `perto-norte.png`, `perto-centro.png`,
`perto-sul.png` (aproximações), `pista-de-terra.png` (sul do aeródromo, com a pista de terra), `pista-completa.png` (pista principal inteira). Escala pela pista principal: 4.967 m de comprimento, 45 m de largura,
cabeceiras 02R/20L, orientação aproximadamente norte–sul. Existe também uma pista de terra de 1.800 m
(02L/20R). Erro aceitável: cerca de 10 m em posição e tamanho.

Convenção de coordenadas: x para leste, z para sul (norte da imagem = −z), metros, origem no centro do
conjunto de hangares (perto do 10). Rotação em graus como o resto do app.

### O que é cada lugar (dito pelo Wel, nomes das imagens)

| Nº | Lugar | Tipo |
|---|---|---|
| 2 | Hangar de montagem final do KC-390 | hangar, com kanbans de exemplo |
| 9 | Hangar da estrutura Super Tucano/KC-390 e montagem final do Super Tucano | hangar, com kanbans |
| 10 | G-1350, hangar da logística | hangar, com kanbans |
| 11 | G-1340, hangar dos aviões comerciais | hangar, com kanbans |
| 15 | G-1160 | hangar vazio |
| — | G-1342 (pequeno, entre 10 e 11) | hangar vazio |
| 7 | Pintura | novo: pintura |
| 3 e 6 | FME (Fábrica de Móveis da Embraer) | novo: fábrica de móveis |
| 12 | Refeitório | refeitório |
| 14 | COBE (Corpo de Bombeiros) | bombeiros |
| 17 | Auditório (fachada espelhada) | auditório |
| 13 | SAAB–Embraer | escritório, nome "SAAB–Embraer" |
| 20 | Centro de Serviços Aeronáuticos | centro de serviços |
| 21 | Subestação de energia (CPFL) | novo: subestação |
| — | G-1190B Recepção | escritório |
| — | Monumento Phenom; réplica do Super Tucano da Esquadrilha da Fumaça (rotatória) | novo: monumento |
| — | Plataformas de ônibus | terreno "ponto de ônibus" + prédio "cobertura" |
| 16 | Pátio de aeronaves | terreno: pavimento |
| 18 | Estacionamento | terreno: estacionamento |
| 1, 4, 5, 8, 19 | sem informação | prédio genérico (ou pavimento, se a imagem mostrar só piso) |

Também entram, vistos na imagem: pista principal, pista de terra, taxiways e ligações com o pátio, ruas
internas, rotatória e a estrada à direita (como rua larga).

### Tipos novos

- Prédios: `pintura`, `fabrica_moveis`, `subestacao`, `monumento`, `cobertura`. Cada um com casca em código
  no estilo da etapa 1. Cobertura: telhado baixo e fino sobre pilares, sem paredes. Monumento: base baixa
  com uma forma simples em cima (sem copiar o desenho real de nenhum avião). Entram no catálogo de modelos
  com `url: null`.
- Terreno: `bus_stop` (pavimento com marcações de vagas para ônibus) e `dirt_runway` (pista de terra, cor
  de terra, sem marcações). Ficam na ordem de camadas junto com pista/taxiway.
- Limite da pista sobe para 5000 × 60 m (a pista de terra também usa esse limite).

### Fábrica padrão e "Restaurar planta padrão"

- A planta substitui `demoFactory()` como fábrica da primeira abertura (sem nada salvo ou dado inválido).
  Quem já tem fábrica salva continua com a dela.
- Botão "Restaurar planta padrão" no pátio (menu da barra de cima). Usa `HoldButton` (segurar para
  confirmar) com o texto avisando que substitui a fábrica inteira, incluindo o conteúdo dos hangares, e
  sugerindo exportar um backup antes. Depois de restaurar, limpa os históricos de desfazer, como a
  importação de backup.
- Os kanbans de exemplo dos hangares 2, 9, 10 e 11 vêm do gerador de exemplo que já existe, em quantidade
  modesta, com caixas azuis.
- A abertura enquadra os prédios (regra da etapa 1), não a pista inteira.
- Os conjuntos de dados de desenvolvimento (`?data=...`) continuam funcionando.

### Orçamento de desenho

O limite de +20 da etapa 1 foi para um prédio de cada tipo. Para a planta padrão (~30 prédios, ~40 peças de
terreno), o limite passa a ser: na vista de abertura e em "Enquadrar o pátio", no máximo 200 chamadas de
desenho, contando sombras e rótulos. Se passar, o construtor pode juntar as cascas que não são hangar numa
malha por tipo, ou tirar a sombra de peças pequenas (monumentos, coberturas). A medição vai no relatório.

## Decisões tomadas na revisão do design (chamadas do Claude, o Wel pode corrigir)

- **Escala:** a régua principal é a pista inteira em `pista-completa.png` (ver abaixo). Nas imagens de
  perto, calibrar em `perto-sul.png` pelos aviões estacionados no pátio 16. Os dois de baixo são
  KC-390 (comprimento 35,2 m, envergadura 35,05 m); os de cima são jatos comerciais. Conferir com a
  largura da pista (45 m) e entre as imagens por prédios que aparecem em mais de uma. Anotar no relatório
  a escala usada em cada imagem (m/px).
- **Tamanho máximo do hangar:** `HALL_LIMITS` sobe para 300 × 200 m. Os testes e o painel acompanham.
- **Hangares em L:** a parte principal (o salão retangular maior) é o hangar com interior; as alas viram
  prédios do tipo que fizer sentido (genérico, pintura etc.) com o mesmo nome e sufixo ("Pintura (ala
  leste)").
- **Peças que encostam:** prédios ganham um campo opcional `group` (texto). Prédios do mesmo grupo não
  colidem entre si (a regra dos 6 m vale só entre grupos diferentes ou sem grupo). Alas e anexos da planta
  usam o grupo do prédio principal. O cartão não mostra o grupo nesta etapa; o sanitize aceita texto até
  40 caracteres ou descarta.
- **Quem já tem fábrica salva:** continua com a dela, inclusive o Wel; para ver a planta, usa o botão.
  Não há detecção de "fábrica de exemplo sem edição".
- **Kanbans de exemplo:** reaproveitar o gerador do layout inicial do H-01 (`initialLayout` ou o que
  existir), adaptado ao tamanho de cada hangar, com quantidade que preencha uma faixa do salão sem pesar
  (no máximo 40 kanbans por hangar). Caixas azuis.
- **Botão "Restaurar planta padrão":** num menu novo "Fábrica" na barra de cima do pátio, dentro de um
  painel que não fecha ao pressionar o `HoldButton`. Depois de restaurar: fica no pátio, sem hangar ativo
  em cache, históricos limpos, aviso "Planta padrão restaurada.".
- **Ids e ordem:** hangares `H-01…` do norte para o sul, depois de oeste para leste; o mesmo para `P-NN` e
  `S-NN`. O primeiro hangar da lista não precisa ser o aberto (o app abre no pátio).
- **`demoFactory()`:** continua existindo como conjunto de desenvolvimento (`?data=demo`) e nos testes que
  a usam; só deixa de ser a fábrica da primeira abertura.
- **Pista principal (mostrada inteira pelo Wel em `pista-completa.png`):** a imagem mostra os 4.967 m de
  ponta a ponta, então serve de régua principal da visão geral (m/px = 4967 / comprimento da pista em px).
  Os prédios ficam junto do terço norte da pista; a pista se estende bem ao sul deles. A posição em z da
  pista sai dessa imagem, não do centro dos prédios. A área de giro no meio da pista (ligação a oeste) e a
  estrada à direita, que acompanha o aeródromo, também aparecem nela.
- **Pista de terra (mostrada pelo Wel em `pista-de-terra.png`):** paralela à pista principal, do lado
  oeste (do outro lado em relação aos prédios), 1.800 m, com a ligação de terra que sai da ponta sul e vai
  até a cabeceira da pista principal. Entra como `dirt_runway`; a ligação como rua de terra (`dirt_runway`
  estreito ou rua). Os caminhos de terra a leste da pista, perto do Centro de Serviços, também entram como
  terreno de terra. A imagem também mostra a ponta sul da pista principal com a área de giro.
- **Orçamento:** primeiro juntar cascas que não são hangar numa malha por tipo; depois tirar sombra de
  peças pequenas (monumento, cobertura, subestação); por último juntar peças de pavimento vizinhas.
- **Ruas:** estrada à direita com 12 m; ruas internas pela imagem (8 a 10 m). Sobreposição de ruas é
  aceitável se não piscar (ordem de desenho já resolve). O estacionamento 18 pode ser um ou mais
  retângulos girados.
- **Lugares sem número ou sem informação:** entram se forem claramente prédios na imagem; o construtor
  decide entre prédio genérico e pavimento pelo que a imagem mostra.

## Para o construtor decidir

- As medidas exatas de cada prédio e peça, dentro do erro aceitável.
- Como dividir prédios em L em mais de um retângulo (cada parte é um prédio com o mesmo nome e sufixo, ex.
  "Pintura (ala norte)").
- Cores e formas dos tipos novos, no estilo atual.
- Nomes dos prédios genéricos e quantos kanbans de exemplo por hangar.
- Onde a planta fica no código (arquivo de dados em `domain/demo/`), respeitando o limite de 300 linhas
  (pode dividir em mais de um arquivo).
