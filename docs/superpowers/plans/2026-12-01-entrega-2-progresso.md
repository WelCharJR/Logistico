# SDD ledger — plan: /home/claude/lg/docs/superpowers/plans/2026-12-01-entrega-2-patio.md

Repo: /home/claude/lg, branch local entrega-2 (de origin/main b5b7837). Nunca dar push.
Pasta do Wel: C:\Users\Usuario\Downloads\Projeto\Logistico (CRLF via device_commit_files force:true, ~15 s após gravar em /mnt/user-data/outputs). Wel commita sozinho.
Dev server: cd /home/claude/lg && nohup npx vite --port 5175 --strictPort > /tmp/dev.log 2>&1 &
Playwright: Chrome swiftshader (exemplos em /home/claude/tools/t5, e1t4).
Ruling: commits locais e entrega por cópia no fim — custo: nenhum.
Ruling: folga 6 m, margem 40 m, "Entrar" sem voo nesta entrega, busca desativada no pátio — aprovados pelo Wel (16:19).

## Tasks
Task 1: implementer dispatched (sonnet, agent a59c8f2c115bde005), BASE ef49f08. Agentes instruídos a usar Graphify (pedido do Wel).
Task 1: implementer DONE (7e20c35), 112 testes
Task 1: complete (commits ef49f08..7e20c35, review clean)
Task 1: minor (deferred): renomear duplicado pode tirar o id de um original posterior ([H-01,H-01,H-02] → original vira H-03)
Task 2: implementer dispatched (sonnet, agent ae4d456c6ff33f49b), BASE 7e20c35
Task 2: implementer DONE (1d87a74), 121 testes
Ruling: overlaps exige vão livre ≥ 6 m entre os prédios (a cresce a folga inteira), não "clearance/2" — o texto do plano contradizia os próprios casos de teste; vale o spec "6 m livres" — custo se errado: hangares podem ficar 3 m mais afastados que o pretendido.
Task 2: review → Needs fixes (overlaps assimétrico em giro livre). Fix round 1 enviado (+ docks/gates no update, layout vazio novo, rotação padrão). FIX_BASE 1d87a74
Task 2: fix round 1/5 (5 addressed, 0 open; commits 1d87a74..0eca2f9)
Task 2: complete (commits 7e20c35..0eca2f9, review clean após 1 rodada)
Task 2: minor (deferred): updateBuilding com gates: null lança erro
Task 3: implementer dispatched (sonnet, agent a4583bff12ada7c9e), BASE 0eca2f9
Task 3: implementer DONE_WITH_CONCERNS (003fdbf), 127 testes
NOTA p/ Task 6: layout do hangar ativo carrega gates/docks (via layoutOf); withLayout grava de volta → ao editar portões/docas no pátio, recarregar o layout ativo ou tirar gates/docks antes do withLayout (senão valor velho sobrescreve).
Task 3: complete (commits 0eca2f9..003fdbf, review clean)
NOTA p/ Task 6: hallKey em useHangarScene.js:69 só usa width x depth — mudar portões/docas não recria a cena; incluir gates/docks na chave.
Task 3: minor (deferred): opção trailerLength de buildTruck sem uso; buildHall.js com 295 linhas
Task 4: implementer dispatched (sonnet, agent ac2bb832d71aa5df9), BASE 003fdbf
Task 4: implementer DONE (35c135e): casca 5 meshes / 2.922 triângulos; 131 testes; theme.textTexture tolera node
Task 4: complete (commits 003fdbf..35c135e, review clean)
Task 4: minor (deferred): teste de portões/docas da casca não prova remoção; merge assume geometrias indexadas; vidro da casca projeta sombra; comentário velho e console.log no teste
Task 5: implementer dispatched (opus, agent a15aa14805ecf9d2d), BASE 35c135e
Task 5: implementer DONE (cbb67aa): 136 testes; 10 hangares = 72 calls / 58k triângulos
Ruling: os selos precisam aparecer na vista geral do pátio (o spec quer nome+alertas visíveis no pátio); o limite de 250 m do plano era um erro meu — subir LABEL.hideBeyond para 700 m na rodada de correção — custo se errado: selos sobrepostos de muito longe.
Task 5: review Approved (35c135e..cbb67aa). Follow-up enviado ao implementer: selos 700 m (ruling), forceContextLoss nos dois palcos, maxRadius no fitBounds, arrasto protegido de sync. FIX_BASE cbb67aa
Task 5: minor (deferred): sem testes do sitePointer; onCancel não zera samples/pinch
Task 5: follow-up re-review clean (cbb67aa..35408bc)
Task 5: complete (commits 35c135e..35408bc)
Task 5: minor (deferred): casca arrastada reconstruída no meio do arrasto vai para (0,0); cursor fica "grabbing" após drag perdido
Task 6: implementer dispatched (opus, agent af8e6329ce3d229ad), BASE 35408bc
Task 6: implementer DONE (793a2cd, 8b6d71d), 138 testes; restaurar backup zera históricos; desfazer '+ Hangar' remove com conteúdo (Ctrl+Y volta)
Task 6: review → Needs fixes (desfazer do pátio reverte redimensionamento feito dentro do hangar e pode gravar hangares sobrepostos). Fix round 1 enviado (+ sem seleção na 1ª abertura, Ctrl+Z com foco em slider). FIX_BASE 8b6d71d
Task 6: minor (deferred): comentário enganoso em useLayoutStore:846 (ações do pátio leem factory do render)
Task 6: fix round 1/5 (3 addressed, 0 open; commits 8b6d71d..2cb889b)
Task 6: complete (commits 35408bc..2cb889b, review clean após 1 rodada)
Task 6: minor (deferred): fixture do teste de sobreposição inconsistente (x=38 com 80 m); aviso de tamanho mostra valor pedido; fábrica salva já sobreposta bloqueia todo desfazer do pátio
Task 7: implementer dispatched (sonnet, agent a6c83852952dac626), BASE 2cb889b
Task 7: implementer DONE (3335104), 142 testes; ?data=factory: 74 calls / 58.492 triângulos
Task 7: complete (commits 2cb889b..3335104, review clean)
Task 7: minor (deferred): import duplicado em worstCase.js; parênteses sobrando em useLayoutStore:46; sem teste do factory10
Final review: dispatched sobre b5b7837..HEAD
Final review: With fixes (só triviais). Fix wave agora: console.log no teste, import duplicado, parênteses, comentários velhos, laje×gramado (z-fighting), desfazer do pátio recusa só sobreposições novas, H-01 da demo sem estações do Super Tucano, R com foco em slider.
Para a entrega 3: telhado da casca precisa ser malha separada (esmaecer no voo); interior vai num grupo com a pose do prédio; piso do interior × gramado.
Fix wave: dispatched, FIX_BASE 3335104
Fix wave: complete (3335104..b37a802, re-review clean)
