# Backlog

Prioridade: P1 (próximo) · P2 · P3.

Critério de escopo: o app é organizacional — ver de forma efetiva onde entra e onde sai o dinheiro, para achar pontos de melhoria e controle.

- P1 — v1.5.0: lembrete local (dia 1º fechar o mês; parcelas a vencer), backup automático do .json, bloqueio por PIN/biometria, atalho ao segurar o ícone, widget Android (sobra do mês + lançar), notificação do resumo mensal.
- P1 — v1.6.0: importar extrato OFX/CSV com categorização por palavras-chave (`rules/category-keywords.json` + `settings.categoryRules`), detectar assinaturas (gastos que se repetem), lançar por texto ("uber 25 ontem").
- P1 — v1.7.0: orçamento base zero (cada real da renda com destino), patrimônio líquido com evolução, tela de resumo mensal com destaques ("gastou 30% a mais em Transporte").
- P3 — Editar um lançamento já feito (hoje: apagar e lançar de novo).

- P1 — Confirmar o formato exato do arquivo ESTADO ATUAL com um exemplo real e ajustar `core/export.ts`.
- P2 — Ordem manual dos custos fixos (hoje seguem a ordem do id).
- P2 — Renda CLT com data de desligamento e férias calculadas (hoje férias entram como valor líquido informado).
- P3 — Play Store: gerar `.aab` (`bundleRelease`) e ativar Play App Signing com a mesma chave.
- P3 — Dependentes e desconto simplificado no IRRF.
- v2 — Diagnóstico (métricas, tendências, gráficos), mais alertas.
- v3 — Metas, simuladores, base de conhecimento (`/src/knowledge`).
- v4 — Análise por API via servidor próprio (novo `AnalysisProvider`), contas, sincronização, lojas (Capacitor).
