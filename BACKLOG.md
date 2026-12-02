# Backlog

Prioridade: P1 (próximo) · P2 · P3.

Critério de escopo: o app é organizacional — ver de forma efetiva onde entra e onde sai o dinheiro, para achar pontos de melhoria e controle.

- P3 — Importar também as entradas do extrato direto no fechamento (por fonte).
- P2 — Metas com prazo usando o "Guardar" do plano base zero (v3 do roadmap).

- P1 — Confirmar o formato exato do arquivo ESTADO ATUAL com um exemplo real e ajustar `core/export.ts`.
- P2 — Ordem manual dos custos fixos (hoje seguem a ordem do id).
- P2 — Renda CLT com data de desligamento e férias calculadas (hoje férias entram como valor líquido informado).
- P1 — Play Store: gerar `.aab` (`bundleRelease`) e ativar Play App Signing com a mesma chave (v1.9).
- P3 — Dependentes e desconto simplificado no IRRF.
- v2 — Diagnóstico (métricas, tendências, gráficos), mais alertas.
- v3 — Metas, simuladores, base de conhecimento (`/src/knowledge`).
- v4 — Análise por API via servidor próprio (novo `AnalysisProvider`), contas, sincronização, lojas (Capacitor).
- P3 — Dinheiro em centavos inteiros (hoje `number` em reais com `round2` em cada passo, testado). Exige esquema novo e mexe em todo o núcleo; só vale se aparecer erro de arredondamento real.
- P2 — Consultas por mês no banco (hoje `loadAll` lê tudo a cada mudança). Medir com alguns anos de dados antes de mudar.
