# SDD ledger — plan: /home/claude/lg/docs/superpowers/plans/2026-12-01-entrega-1-dados-fabrica.md

Repo: /home/claude/lg, branch local entrega-1 (a partir de origin/main 5bd6c07). Nunca dar push.
Pasta do Wel: C:\Users\Usuario\Downloads\Projeto\Logistico (CRLF via device_commit_files force:true, ~15 s após gravar em /mnt/user-data/outputs). Wel commita sozinho.
Dev server: cd /home/claude/lg && nohup npx vite --port 5175 --strictPort > /tmp/dev.log 2>&1 &
Playwright: Chrome swiftshader (ver /home/claude/tools/t4, t5 para exemplos).

## Pre-flight
T1 (useScreenPrefs) → T4 (App ganha args): ok. T2 → T3 → T4 por interfaces do plano: ok.
Ruling: commits locais no sandbox e entrega por cópia no fim (como na entrega 0) — custo: nenhum.
Ruling: Wel dispensou preservar dados atuais (2026-12-01 14:12); plano já simplificado.

## Tasks
Task 1: implementer dispatched (sonnet, agent aa777cbaffd0d2b4b), BASE 1e78bc5
Task 1: implementer DONE (32d7c93)
Task 1: complete (commits 1e78bc5..32d7c93, review clean)
Task 2: implementer dispatched (sonnet, agent a4baf3f6178ae0724), BASE 32d7c93
Task 2: implementer DONE_WITH_CONCERNS (1deddf0): rotation default movido p/ sanitizeFactory; readBackup valida kanbans crus antes de sanitizar
Task 2: complete (commits 32d7c93..1deddf0, review clean; minors p/ revisão final: ids duplicados em sanitizeFactory; re-export initialLayout em factory.js)
Ruling: Task 3 mantém loadLayout (o brief manda remover, mas useLayoutStore ainda usa); remoção vai para a Task 4 junto com o último uso — custo: nenhum.
Task 3: implementer dispatched (sonnet, agent abb2b019f9515557c), BASE 1deddf0
Task 3: implementer DONE (08bd672), 101 testes
Task 3: review → Needs fixes (quota só por name; faltam testes Firefox/código 22/1014). Fix round 1 enviado ao implementer. FIX_BASE 08bd672
Task 3: fix round 1/5 (3 addressed, 0 open; commits 08bd672..5891fb9)
Task 3: complete (commits 1deddf0..5891fb9, review clean após 1 rodada)
Task 4: implementer dispatched (opus, agent ae47b7edee25c330a), BASE 5891fb9
Task 4: interrompida por limite (15:10); código + testes ok, sem commit; retomada 15:40 via SendMessage
Task 4: implementer DONE (3d023ea); smoke a–f ok; 'quase cheio' não testado no navegador
Task 4: complete (commits 5891fb9..3d023ea, review clean)
Task 4: minor (deferred): localStorage lido fora de try no mount (SecurityError derruba a tela — regressão vs loadLayout)
Task 4: minor (deferred): erro "unknown" ao salvar fica em silêncio
Task 4: minor (deferred): aviso de cheio repete a cada gravação e cobre outros avisos
Task 4: minor (deferred): sem teste automático do aviso quase cheio/cheio
Task 2: minor (deferred): sanitizeFactory não recusa ids duplicados; re-export initialLayout em factory.js
Final review: dispatched sobre origin/main(5bd6c07)..HEAD
Final review: With fixes. Corrigir agora: #1 localStorage fora de try (tela branca com armazenamento bloqueado), #2 erro "unknown" silencioso, #6 re-export sem uso, #10 texto do spec. Para o início da entrega 2: ids duplicados, prédio inválido derruba fábrica inteira, campos novos precisam entrar no sanitizeFactory, histórico do pátio.
Fix wave: dispatched, FIX_BASE 3d023ea
Fix wave: complete (3d023ea..b416ea3, re-review clean). Parked: searchMemory.js lê localStorage fora de try (pré-existente; correção negada pelo classificador como fora de escopo) — perguntar ao Wel.
