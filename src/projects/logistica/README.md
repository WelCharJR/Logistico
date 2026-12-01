# Logistica (hangar 3D)

## Pastas

```
app/              App.jsx (monta tudo; único lugar que conhece todas as camadas e o dev) e os hooks que o dividem: layout, busca de material, navegação, ações do hangar, ferramentas de desenho e atalhos de teclado
domain/           regras e dados puros, sem React nem Three
  hangar/         layout, tamanho do galpão, posicionamento e layout das estações
  stations/       status das estações
  stock/          estoque e grupos do inventário
  search/         memória de buscas
  history/        histórico
  demo/           áreas e conteúdos de demonstração
dev/              ferramentas de desenvolvimento (dados de pior caso, DevDataToggle)
scene/            tudo que usa Three.js
  core/           tema, câmera, órbita, dia/noite, oclusão
  motion/         animações (hover, elevação, pino, varredura)
  nav/            rota e navegador
  hangar/         construção da cena do hangar e o hook useHangarScene
ui/               componentes React
  shell/          barra superior, painel da cena, KPIs
  hangar/         cartões e modais do hangar
  inventory/      gaveta de inventário
  common/         componentes genéricos (HoldButton)
styles/           index.css (só @imports) e 15 arquivos numerados por região (00-tokens a 14-inventory-groups); a ordem numérica é a ordem da cascata e deve ser mantida
```

## Regras

As importações só descem: app → ui → scene → domain; dev só é importado por app; domain não importa React, Three nem lucide-react.

`architecture.test.js` verifica apenas:

1. Camadas: `domain` não importa React, Three nem outras camadas; `scene` não importa `ui`, `app` nem `dev`; `ui` não importa `app` nem `dev`; `dev` só é importado por `app`.
2. Arquivos de código com até 300 linhas; exceções só em `EXCEPTIONS` no teste, com motivo.

"Teste ao lado do arquivo" (`x.test.js` na mesma pasta de `x.js`) é uma convenção, não é verificada.
