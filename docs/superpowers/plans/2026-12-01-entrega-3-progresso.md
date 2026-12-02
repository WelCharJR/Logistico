# SDD ledger — plan: /home/claude/lg/docs/superpowers/plans/2026-12-01-entrega-3-entrar-sair.md

Repo: /home/claude/lg, branch local entrega-3 (de origin/main 1f1afe1). Nunca dar push.
Pasta do Wel: C:\Users\Usuario\Downloads\Projeto\Logistico (CRLF via device_commit_files force:true, ~15 s após gravar em /mnt/user-data/outputs). Wel commita sozinho.
Agentes: usar Graphify (repository_id WelCharJR/Logistico) nas consultas; o índice pode atrasar.
Dev server: cd /home/claude/lg && nohup npx vite --port 5175 --strictPort > /tmp/dev.log 2>&1 &
Playwright: Chrome swiftshader (exemplos em /home/claude/tools/e2t5, e2t6, e2t7).
Ruling: mundo único visual (pátio em volta do hangar com pose inversa; interior continua na origem) — aprovado pelo Wel (20:48).
Ruling: commits locais e entrega por cópia no fim — custo: nenhum.

## Tasks
Task 1: implementer dispatched (sonnet, agent a90926cb0414bc78d), BASE 86df250
Task 1: implementer DONE (d82f4da), 150 testes
NOTA entrega: commit d82f4da incluiu .superpowers/.../task-1-report.md (git add -f) — excluir .superpowers da lista de cópia ao Wel.
Task 1: complete (commits 86df250..d82f4da, review clean; convenção de ângulo confere nos dois palcos)
Task 2: implementer dispatched (sonnet, agent aede9440a1c526db3), BASE d82f4da
Task 2: implementer DONE (a9a63ca), 153 testes; ?data=factory 94 calls (antes 74)
Task 2: complete (commits d82f4da..a9a63ca, review clean; 50k triângulos é por casca)
NOTA p/ Task 4: applyRoof marca needsUpdate a cada chamada — só marcar quando transparent mudar (o voo chama por quadro).
Task 3: implementer done (opus ae641c187342359af) f711b6c, 155 tests, +1..+16 calls; review pending
Task 3: complete (commits a9a63ca..f711b6c, review clean; 6 Minor em task-3-review.md)
Ruling: Minors levados à Task 4 — App.jsx chaveia a tela por activeId (conflita com cache/voo) e duplo clique em outra casca durante desenho perde o rascunho — Task 4 já mexe nesses pontos; custo se errado: pequeno retrabalho.
Task 4: implementer dispatched (opus), BASE f711b6c
Task 4 agent id: a729e8baac2e05e1c
Task 4: implementer DONE_WITH_CONCERNS 3be2979 (158 tests; mount frame 120-190ms dev at click, kanban steps up to 57ms swiftshader; leak check ok); review pending
Task 4 review: spec ❌ (50ms não demonstrado), Important: (1) sem pré-aquecimento GPU antes da troca useHangarScene.js:45,132,157; (2) recriação do palco dentro do hangar monta só 8ms createStage.js:133. Minor: openFromSearch descarta pedido se estante não montada (risco Task 5). Fix round 1 → implementer a729e8baac2e05e1c
Ruling (decisão do Wel, 01/12 23:33): requisito 'nenhum quadro acima de 50 ms' retirado — o Wel avalia a lentidão na máquina dele. Re-review da Task 4 não julga mais o limite de 50 ms; só pré-aquecimento/recriação/busca.
Task 4: fix round 1 implementer done 50eedd5 (164 tests); re-review pending
Task 4: fix round 1/5 (2 Important + 1 Minor addressed, 1 new Important open — drawnLimit fica 0 num hangar sem áreas/caminhos montado escondido, useHangarScene.js:125-132; commits 3be2979..50eedd5). Fix round 2 → implementer
Task 4: fix round 2/5 (1 addressed, 0 open; commits 50eedd5..b0d2a0a)
Task 4: complete (commits f711b6c..b0d2a0a, review clean; 166 tests)
Task 4: minor (deferred): ver task-4-review.md (pontos menores restantes: testes de useHangarTransition; ganchos de medição em DEV/VITE_PERF; 3º quadro após chegar 78-206ms swiftshader, possível recompilação da troca de transparência das paredes)
Task 5: implementer dispatched (opus), BASE b0d2a0a
Task 5 agent id: ad36f96694be5ca8e
Task 5: implementer done 6b2b182 (171 tests); review pending
Task 5 review: spec ✅, Important: gaveta lista caixas da fábrica toda numa lista plana (InventoryDrawer.jsx:220). Fix round 1 → implementer ad36f96694be5ca8e
Task 5: fix round 1 implementer done 210f2ec (173 tests); re-review pending
Task 5: fix round 1/5 (1 addressed, 0 open; commits 6b2b182..210f2ec)
Task 5: complete (commits b0d2a0a..210f2ec, review clean; 173 tests)
Task 5: minor (deferred): ?hangar= fica na URL (recarregar reabre) — perguntado ao Wel, sem resposta
Final review: pending
Decisão do Wel (02/12 12:02): ?hangar= deve ser limpo do endereço depois de abrir — entra na onda de correções da revisão final.
Final review: pronto com correções; 1 Important (palco em cache reconstruído por inteiro quando o tamanho/portões mudam no pátio, useHangarScene.js:96-107,161) + minors recomendados (tela inerte durante voo; limpar ?hangar= — Wel disse sim). Fix wave → implementer a729e8baac2e05e1c, FIX_BASE 210f2ec
Final fix wave: implementer done 88526e4 (174 tests); scoped re-review pending
Final fix wave: re-review clean (5/5 addressed; commits 210f2ec..88526e4)
