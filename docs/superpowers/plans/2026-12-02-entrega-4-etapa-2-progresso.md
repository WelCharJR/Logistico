# SDD ledger — plan: docs/superpowers/plans/2026-12-02-entrega-4-etapa-2-planta-gaviao-peixoto.md
Spec: docs/superpowers/specs/2026-12-02-entrega-4-etapa-2-planta-gaviao-peixoto-design.md (aprovado pelo Wel 18:39; plano aprovado 18:51)
Base: 9e5a28a (branch entrega-3). Regras: rules.md nesta pasta.
## Pre-flight
| Par | Achado |
|---|---|
| T1→T2..T5 | tipos/limites/group consumidos depois — ok |
| T3→T4 | gaviaoPeixotoFactory → loadFactory/restaurar — ok |
| T4/T5 | ambos mexem no pátio; sequenciais — ok |
Ruling: contagem de testes 237 (node --test) vs 239 (npm test inclui scripts/*.test.mjs) — ambas válidas; usar a do comando citado — custo: nenhum.
Ruling: "Exportar backup" no menu Fábrica e transition.forget() aceitos (necessários para o que o spec pede) — custo se errado: pequeno.
Task 1: implementer dispatched (sonnet), BASE 9e5a28a
Task 1 agent id: a4e8a5e11e39a3b7c
Task 1: implementer done f1cb3f2 (249 tests); review pending. NOTA p/ Task 2: buildOtherShell.test.js exclui STAGE2 — reincluir os 5 tipos
Task 1: complete (commits 9e5a28a..f1cb3f2, review clean)
Task 1: minor (deferred → Task 2): useSiteActions.js:17 FEMININE sem dirt_runway ("Pista de terra criado"); remover exclusão STAGE2 em buildOtherShell.test.js
Task 2: implementer dispatched (opus), BASE f1cb3f2
Task 2: implementer done 3404ca1 (250 tests; factory-terrain 115 ≤ 129); review pending
Task 2: complete (commits f1cb3f2..3404ca1, review clean)
Ruling: ⚠️ teto 129 medido sem rótulos (abertura mais longe) — aceito: o custo por tipo (+3) foi confirmado e o teto que vale para a planta é ≤200 na Task 5 — custo se errado: nenhum para o usuário (é só o conjunto de teste).
Task 2: minor (deferred): vagas do ponto de ônibus sem linha final no +x (terrainGeometry.js ~80); exports internos em shellParts.js; transformador da subestação 0,15 m além em 8 m de largura
Task 3: implementer dispatched (opus), BASE 3404ca1
Task 3 agent id: a7bc69ac9c20522f2
Task 3: implementer done 54c1a4e (258 tests; 127 chamadas); review pending. Dúvidas p/ Wel: hangar 2 ambíguo; ligação de terra vai à área de giro do meio
Task 3: complete (commits 3404ca1..54c1a4e, review clean; ⚠️ 3 dúvidas enviadas ao Wel: hangar 2, ligação de terra, G-1342)
Ruling: seguir para a Task 4 sem esperar as respostas do Wel — as respostas mudam só dados (gpxBuildings/gpxTerrain/HALL min) e entram na onda de correções final — custo se errado: retrabalho pequeno nos dados.
Task 3: minor (deferred → final): grupos com prédios que não encostam (FME 8,5 m; G-1160, Refeitório, Plataformas 2–3,5 m) e "Prédio 8" no grupo Pintura sem nome de ala (gpxBuildings.js)
Task 4: implementer dispatched (opus), BASE 54c1a4e
Task 4: implementer done 0b1ffb4 (264 tests); review pending
Resposta do Wel (19:50): o hangar em L inteiro é a montagem final do KC-390 → a ala norte do L deve se chamar "Montagem final KC-390 (ala …)"; o galpão menor separado continua "Galpão norte". Vai na onda final.
Ruling: sem resposta sobre ligação de terra e G-1342 → manter como está (ligação até a área de giro, como as imagens mostram; G-1342 40×30) — custo se errado: ajuste de dados.
Task 4: complete (commits 54c1a4e..0b1ffb4, review clean)
Ruling: Task 5 (orçamento) sem implementação — a planta já mede 127 chamadas na abertura, Enquadrar e afastado (Tasks 3 e 4), abaixo de 200; os cortes são condicionais. A revisão final refaz a medição — custo se errado: achar estouro só no fim.
Task 5: complete (sem mudanças; medição 127 ≤ 200)
Final review (Task 6): dispatched (opus), base 9e5a28a
Final review: pronto (0 Critical/Important; máx 130 chamadas; regressão ok; sem imagens). Onda final opcional: title na lista de prédios (SiteScreen.jsx:190-192); grupos com folga (FME 8,5 m; G-1160, Refeitório, Plataformas). Fix wave → implementer a7bc69ac9c20522f2, FIX_BASE 0b1ffb4
Final fix wave: implementer done 1b9386a (265 tests); re-review pending
Final fix wave: re-review clean (2/2; commits 0b1ffb4..1b9386a). Entrega em CRLF.
