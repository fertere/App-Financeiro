# Backlog

Prioridade: P1 (próximo) · P2 · P3.

Critério de escopo: o app é organizacional — ver de forma efetiva onde entra e onde sai o dinheiro, para achar pontos de melhoria e controle.

- P3 — Importar também as entradas do extrato direto no fechamento (por fonte).

- P1 — Confirmar o formato exato do arquivo ESTADO ATUAL com um exemplo real e ajustar `core/export.ts`.
- P2 — Ordem manual dos custos fixos (hoje seguem a ordem do id).
- P2 — Renda CLT com data de desligamento e férias calculadas (hoje férias entram como valor líquido informado).
- P1 — Play Store: criar a conta de desenvolvedor, ativar Play App Signing com a mesma chave, teste fechado (12 testadores por 14 dias para conta pessoal nova; confirmar no Play Console) e ficha da loja. O `.aab` já sai na Release desde a v1.9.
- P2 — Simplificar a navegação em torno de planejar → lançar → fechar, depois de um mês de uso real.
- P2 — Preencher `rules/support.json` (chave Pix, GitHub Sponsors) quando o Victor decidir as formas de apoio.
- P3 — Dependentes e desconto simplificado no IRRF.
- v2 — Diagnóstico (métricas, tendências, gráficos), mais alertas.
- v3 — Metas, simuladores, base de conhecimento (`/src/knowledge`).
- v4 — Análise por API via servidor próprio (novo `AnalysisProvider`), contas, sincronização, lojas (Capacitor).
- P3 — Dinheiro em centavos inteiros (hoje `number` em reais com `round2` em cada passo, testado). Exige esquema novo e mexe em todo o núcleo; só vale se aparecer erro de arredondamento real.
- P2 — Consultas por mês no banco (hoje `loadAll` lê tudo a cada mudança). Medir com alguns anos de dados antes de mudar.
- P2 — Backup automático cifrado no Google Drive do próprio usuário (precisa de um projeto no Google Cloud com OAuth; custo zero de servidor).
- P2 — Diagrama de fluxo do mês (entradas → fixos, dívidas, categorias, guardado) na tela Indicadores.
- P2 — Premium opcional com IA via servidor próprio (novo `AnalysisProvider`), cobrança pela Play Store; nunca indicar produto ou instituição (CVM).
