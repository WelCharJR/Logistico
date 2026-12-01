# SDD ledger — plan: /home/claude/lg/docs/superpowers/plans/2026-12-01-entrega-0-reorganizacao.md

Spec: /home/claude/lg/docs/superpowers/specs/2026-12-01-fabrica-multi-hangar-design.md
Repo de trabalho: /home/claude/lg (clone novo de origin/main ae98e6e), branch local `entrega-0`. Nunca dar push.
Pasta do Wel: C:\Users\Usuario\Downloads\Projeto\Logistico (entregar em CRLF via device_commit_files, force:true, esperar ~15 s após gravar em /mnt/user-data/outputs).

## Pre-flight
| Par / task | Produz → consome | Achado |
|---|---|---|
| T1 → T2 | reorganize.mjs --apply | ok |
| T2 → T4/T5 | EXCEPTIONS temporárias (App, useHangarScene) removidas | ok |
| T2 → T3 | styles/index.css criado pelo script; T3 divide | ok |
| T1 próprio | Step 5 ensaio usa `git reset --hard` | conflito com bloqueio do ambiente |
| T3 próprio | diff contra HEAD:styles/index.css | ok (commit local da T2) |
| T4/T5 próprios | só reestruturação, mesma assinatura | ok |

Ruling: ensaio da T1 em clone descartável (`git clone /home/claude/lg /tmp/rehearsal-N`), não com reset --hard — o ambiente bloqueia limpeza forçada — custo: nenhum.
Ruling: commits só locais no sandbox (branch entrega-0) para gerar diffs de revisão; a constraint "não commitar" vale para o repo do Wel — custo se errado: nenhum, nada sai do sandbox.
Ruling: entrega ao Wel no FIM da entrega 0, em ordem: (1) scripts/reorganize.*; (2) Wel roda --apply e commita; (3) cópia dos arquivos novos/alterados nos caminhos novos. Antes disso não copiar nada — custo: Wel espera até o fim para ver.

## Tasks
Task 1: complete (commits ae98e6e..b92947b, review clean; minors anotados: rodar o script a partir da raiz do repo — avisar o Wel)
Task 2: implementer done (a688c4b, ea0a193); report transcrito pelo controlador
Task 2: complete (commits b92947b..ea0a193, review clean; minors: guarda de árvore não vazia e regra 'só descem' no README — para a revisão final)
Task 3: complete (commits ea0a193..538db55, review clean; CSS gerado idêntico, mesmo hash)
Task 4: implementer dispatched (opus, agent aee9e29b406d646fe), BASE 538db55
Task 4: interrompida por limite de uso (5h); retomada 2026-12-01 10:20 via SendMessage no mesmo agente; módulos já criados, sem commit
Task 4: implementer DONE_WITH_CONCERNS (9812bdd); bug pré-existente achado: card 'Estação pronta' cobre 'Concluir' no desenho livre — avisar o Wel
Task 4: complete (commits 538db55..9812bdd, review clean; minors: rótulo dividido picking/drawLoop; pointerInput 298 linhas — próximo corte: arrasto de kanban/área)
Task 5: implementer dispatched (opus, agent af78e78e881d19424), BASE 9812bdd
Task 5: implementer DONE (9812bdd..b376a61); não testado no navegador: renomear kanban, editar caixa, botões demo da gaveta, largura de caminho, remover área
Task 5: complete (commits 9812bdd..b376a61, review clean; minors: App 298/300 — próximo corte useScreenPrefs; comentário de dependência em useKeyboardShortcuts:80; interface larga de useDrawingTools)
Final review: dispatched (opus, agent a9503c7fb05bb210e) sobre ae98e6e..b376a61
Final review: With fixes. Important 1–2 (commitar o script antes; conferir HEAD=ae98e6e e árvore limpa) vão para as instruções do Wel. Important 3: Wel clica nos 5 fluxos não testados. Minors a corrigir agora: README; contagem de 300 linhas; guarda de lista vazia; guarda do main() no Windows. Restante pode esperar.
Ruling: corrigir o guard do main() do script agora (realpath/case-insensitive + mensagem) — o Wel roda no Windows/OneDrive, onde um silêncio confundiria — custo se errado: nenhum, MOVES não muda.
Fix wave: dispatched, FIX_BASE b376a61
Fix wave: complete (b376a61..f26528f, re-review clean). Entrega 0 pronta. Entrega ao Wel: lote 1 = scripts/ (agora); lote 2 = arquivos pós-movimento (após ele rodar --apply).
