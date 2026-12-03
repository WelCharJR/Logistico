# Altura própria de cada hangar, alertas no pátio e prédio "Logística"

Pedido do Wel em 03/12, depois das fotos aéreas de Gavião Peixoto. Design curto (mudança pequena).

## Por quê
As fotos mostram hangares de montagem com ~20 m de altura; no app todo hangar tem 8,5 m fixos
(`WALL_HEIGHT` em scene/hangar/buildHall.js e scene/site/buildShell.js). Com isso a torre de controle e a
faixa azul ficam fora de proporção. E no pátio cada hangar mostra o número de alertas no rótulo sempre, o
que polui a vista da fábrica.

## Decisões
1. **Altura do hangar** — campo `height` no hangar (como os prédios comuns), padrão 8,5 m (fábricas salvas
   não mudam), limite 6–30 m. Sanitize, backup e desfazer cobrem. O cartão do hangar (pátio e dentro do
   hangar) ganha o controle de altura no mesmo padrão de largura/profundidade. Casca do pátio (paredes,
   telhado, faixa azul, esmaecer do telhado no voo) e interior (paredes, telhado, portões — que crescem
   junto até um limite) usam essa altura; a câmera de dentro enquadra o hangar mais alto. Sem chamadas de
   desenho a mais.
2. **Alturas na planta** — hangares de montagem e G-1350 ~20 m, G-1160 e G-1342 menores, pela proporção
   das fotos (/home/claude/tools/gpx/foto-aerea-*.png, só referência).
3. **Alertas no pátio** — dentro do hangar os alertas continuam como hoje (por hangar). No pátio, os
   rótulos não mostram o número de alertas por padrão; um botão "Mostrar alertas" (liga/desliga) na barra
   do pátio mostra os alertas de todos os hangares da fábrica. A escolha fica salva nas preferências da
   tela. Os dados de exemplo continuam como estão (decisão do Wel).
4. **Prédio "Logística"** — o "Logistics" da foto rotulada é outro prédio de logística (não o G-1350). O
   "Structural Assembling" da foto é o hangar "Estrutura ST/KC-390 e montagem final ST". Localizar o
   "Logistics" na planta com a foto na orientação certa e renomear para "Logística"; mostrar captura ao Wel.

## Fora do escopo
Altura por prédio para coisas que não são hangar (já existe), alturas diferentes por ala, telhado curvo.
