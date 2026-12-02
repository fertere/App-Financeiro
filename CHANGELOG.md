# Changelog

Formato: [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versão do app em semver; esquema de dados versionado à parte (`SCHEMA_VERSION`).

## [1.10.0] — 2026-12-02
O que os apps pagos têm e cabe na proposta: metas, indicadores e relatório em planilha.
### Adicionado
- **Metas** (Mais → Metas): nome, valor e prazo opcional. Mostra quanto guardar por mês até o prazo, atraso, e sem prazo estima quando chega pelo ritmo dos últimos 3 meses. Compara a soma que as metas pedem com o "Guardar" do plano base zero do mês. Registro do que foi guardado por mês. `core/goals.ts`.
- **Indicadores** (Mais → Indicadores), início do diagnóstico da v2: % da renda em fixos, dívidas e variáveis, taxa de poupança com tendência de 12 meses (fechado = realizado, aberto = previsto), **inflação pessoal** dos fixos (mesmos custos contra 12 meses antes) e **vazamentos** (gastos abaixo de R$ 30 que se repetem, em média por mês e em horas de trabalho). `core/metrics.ts`.
- **Exportar CSV** em Gastos (mês ou resultado da busca): `;` e vírgula decimal, abre direto no Excel/Planilhas. `expensesToCsv` em `core/search.ts`.
- Exportação para o Claude: seções **Metas** e **Indicadores**.
### Alterado
- **Esquema de dados v3 → v4, com migração automática**: tabela nova `goals`. Nada é convertido; backups v1 a v3 continuam restaurando. Backup da v1.10 não abre em versões anteriores.

## [1.9.0] — 2026-12-02
Pronto para outras pessoas: licença, privacidade, loja e menos atrito para lançar.
### Adicionado
- **Licença GNU AGPL 3.0 ou posterior** (`LICENSE`, `package.json`): o código continua aberto, inclusive em versões modificadas.
- **Política de privacidade** publicada junto com o app (`public/privacidade.html` → `/privacidade.html` no GitHub Pages). Exigida pela Play Store.
- **Tela "Sobre e apoiar"** (Mais → Sobre e apoiar): o que acontece com os dados, licença, link do código e como apoiar. Formas de apoio são dados em `rules/support.json` (campo vazio não aparece); links de pagamento externo ficam escondidos no app Android por causa da política do Google Play.
- **"Compartilhar → Finanças"**: texto de notificação ou comprovante do banco ("Compra aprovada: R$ 25,90 em UBER em 02/12") abre a folha de lançamento já preenchida com valor, data, nota e categoria, para conferir e lançar. No APK via `ACTION_SEND` (convertido em `financas://lancar?texto=…` na `MainActivity`); na PWA instalada via `share_target`. `parseSharedText` em `core/textEntry.ts`.
- **`.aab` para a Play Store**: o workflow Android gera `financas.aab` (assinado com a mesma chave) junto com o APK e publica os dois na Release.
### Observações
- **Esquema de dados inalterado (v3)**, sem migração.

## [1.8.0] — 2026-12-02
Versão de consolidação: nada de tela grande nova; corrige o básico antes de abrir o app para outras pessoas.
### Adicionado
- **Editar lançamento**: tocar num gasto (em Gastos ou nos últimos lançamentos do Início) abre a mesma folha preenchida; "Salvar alteração" com "Desfazer". Mudar quem pagou ou a parte de um gasto dividido reabre o acerto.
- **Edição em lote** em Gastos: "Selecionar" → marcar vários → mover para outra categoria ou apagar (com "Desfazer"). `recategorize` em `core/search.ts`.
- **Configuração inicial por perfil** (assistente de 2 passos na 1ª abertura): CLT, PJ, MEI, autônomo/renda variável ou sem renda fixa; custos fixos principais com sugestões; saldo guardado. Os dados de exemplo continuam disponíveis. `core/onboarding.ts`.
- **Backup com senha** (opcional, Configurações → Backup): o arquivo exportado e o backup automático saem cifrados com AES-GCM 256 (chave por PBKDF2-SHA-256, 310 mil iterações). Restaurar pede a senha. `core/backupCrypto.ts`.
- **Tela de erro** (`ErrorBoundary`): se uma tela quebrar, o app mostra o erro com "Exportar backup agora" (lido direto do banco) e "Recarregar", em vez de tela branca.
- **Testes de tela** com Playwright (`e2e/`, `npm run e2e`): primeira abertura pelo assistente, lançar/editar/mover em lote, fechar o mês, importar CSV e backup com senha. Rodam no CI em todo PR (`ci.yml`) e antes do deploy.
### Alterado
- **PIN com PBKDF2** (150 mil iterações) no lugar de SHA-256 simples. PINs antigos continuam funcionando e são regravados no formato novo no primeiro desbloqueio.
- Texto do bloqueio deixa claro o que o PIN protege (a tela) e o que não protege (os dados no aparelho).
- **Lembretes sem alarme exato**: a permissão `SCHEDULE_EXACT_ALARM` saiu do APK (o Google Play a restringe a apps de alarme/agenda). Os lembretes podem chegar alguns minutos depois do horário.
- Testes do núcleo organizados por módulo (`budget.test.ts`, `importer.test.ts`…) em vez de por versão.
### Observações
- **Esquema de dados inalterado (v3)**, sem migração. A senha do backup fica nas preferências do aparelho (`localStorage`), fora do backup.

## [1.7.0] — 2026-12-01
### Adicionado
- **Orçamento base zero** (Mês → Plano do mês): renda prevista − fixos − parcelas − orçamento por categoria − **Guardar** = 0. Mostra quanto falta dar destino (ou o que passou) e "Mandar o resto para Guardar". O plano vale só para aquele mês (copia o do mês anterior ao criar); sem plano, vale o orçamento padrão das configurações. Projeção, barras de orçamento e alertas usam o plano do mês.
- **Patrimônio líquido** (Mais → Patrimônio): o que você tem − o que deve, com evolução de até 12 meses. Saldo guardado e dívidas parceladas entram sozinhos; você adiciona itens (FGTS, investimento, empréstimo…) e atualiza o valor quando muda (cada mês guarda o seu).
- **Resumo do mês** (Mês → Resumo; também abre pela notificação do dia 1º): sobra, entradas e saídas, destaques ("gastou 30% a mais em Transporte"), cada categoria contra a média dos 3 meses anteriores, entradas por fonte e variação do patrimônio.
- **Destaques do mês** no Início (até 2), com link para o resumo.
- Exportação para o Claude: patrimônio líquido (com itens) e destaques do último mês fechado.
- `core/zeroBased.ts`, `core/netWorth.ts` e `categoryComparison` em `core/summary.ts`, com testes.
### Alterado
- **Esquema de dados v2 → v3, com migração automática**: tabelas novas `budgetPlans` (plano base zero por mês) e `netWorthItems` (itens de patrimônio). Nada é convertido; backups v1 e v2 continuam restaurando. Backup da v1.7 não abre em versões anteriores.

## [1.6.0] — 2026-12-01
### Adicionado
- **Importar extrato OFX/CSV** (Mais → Importar extrato, ou em Gastos). Lê OFX 1.x/2.x e CSV de conta ou fatura (separador `;`, `,` ou tab; valores `1.234,56` ou `-1234.56`; datas `dd/mm/aaaa` ou ISO; colunas pelo cabeçalho). Só as saídas viram gasto; as entradas do arquivo aparecem somadas para conferir o fechamento. Prévia com categoria sugerida, duplicados desmarcados (id do banco ou mesma data + valor) e "Desfazer".
- **Categorização por palavras-chave como dados**: `rules/category-keywords.json` (padrão) + regras suas (`settings.categoryRules`, editáveis em Configurações → Regras de categoria). "Lembrar" na prévia cria a regra.
- **Detectar assinaturas**: em Gastos, "Parece assinatura" lista o que se repete em 3+ meses com valor parecido (±15%) e ainda não é recorrente. Um toque transforma em recorrente; o "×" dispensa.
- **Lançar por texto** na folha de lançamento: "uber 25 ontem", "mercado 132,90 #casa", "barbeiro 40 12/02". Preenche valor, nota, categoria (nome da categoria ou regras), data e tags enquanto você digita; Enter lança.
- `core/importer.ts`, `core/subscriptions.ts`, `core/textEntry.ts` com testes.
### Observações
- **Esquema de dados inalterado (v2)**: `Expense.externalId` e `settings.categoryRules` já vieram na v1.4. Sugestões dispensadas ficam no aparelho.

## [1.5.0] — 2026-12-01
### Adicionado
- **Lembretes locais** (APK, `@capacitor/local-notifications`): dia 1º para fechar o mês anterior (some se já fechou), **resumo do mês** com destaques e véspera do vencimento de cada parcela não paga. Horário e cada tipo configuráveis em Configurações → Lembretes. Tocar na notificação abre a tela certa. Reagendado sempre que os dados mudam.
- **Resumo do mês** no núcleo (`core/summary.ts`): categorias com variação ≥ 30% e ≥ R$ 50 contra a média dos 3 meses anteriores, categoria nova, maior gasto e sobra realizada × prevista.
- **Backup automático** do .json: um arquivo por dia quando algo muda, guardando os 7 últimos. No APK vai para `Documentos/Financas` (sobrevive a desinstalar); no navegador, cópias internas com botão "Baixar". Liga/desliga e "Fazer agora" em Configurações.
- **Bloqueio por PIN** (4 a 8 dígitos; só o hash SHA-256 com sal fica salvo) e **biometria** no APK (`@aparajita/capacitor-biometric-auth`). Bloqueia ao abrir e ao voltar depois de 1 minuto fora.
- **Atalho ao segurar o ícone**: "Lançar gasto" (APK: `res/xml/shortcuts.xml` + `financas://lancar`; PWA instalada: `shortcuts` do manifest → `#/lancar`).
- **Widget Android** (3×1): sobra prevista do mês, entradas × saídas e botão "+" que abre o lançamento. Respeita "esconder valores". Plugin local `WidgetBridge` (Java) recebe os textos do app.
### Observações
- **Esquema de dados inalterado (v2).** Lembretes, bloqueio e backup automático são preferências do aparelho (`localStorage`), fora do backup.
- Novas permissões no APK: notificações, alarme exato, iniciar com o aparelho (reagendar lembretes) e biometria.

## [1.4.0] — 2026-12-01
### Adicionado
- **Busca e filtro** em Gastos: texto (nota, categoria, #tag, sem diferenciar acento), categorias, tags, faixa de valor, período e "só divididos". Com filtro ativo, procura em todos os meses e mostra quantidade e total.
- **Orçamento por categoria** com barra de progresso (Gastos) e novo alerta **"Orçamento da categoria"** ao chegar em 80% (limite editável em Configurações → Alertas). A regra é uma entrada nova em `rules/alerts.json`.
- **Lançamento mais rápido**: atalhos com os valores/categorias que você mais repete (90 dias), categorias ordenadas pelo uso, e opções "Dividido", "Todo mês" e "Tags" na mesma folha.
- **Gastos recorrentes**: marque "Todo mês" e o app lança sozinho no dia (meses curtos caem no último dia). Lista e botão de parar em Gastos → Recorrentes. Apagar um lançamento gerado não faz ele voltar.
- **Gasto compartilhado e acerto de contas**: quem pagou e a sua parte (50/40/60%/tudo do outro). Na sobra entra só a sua parte. Tela "Acerto de contas" (Início e Mais) com quem deve a quem e "Marcar tudo como acertado".
- **Tags** nos lançamentos (`#viagem`, `#casa`…), além da categoria.
- **Entradas por fonte** no fechamento (salário, YouTube, 13º, PLR, outras entradas); o total recebido é a soma. Fechamentos antigos continuam com o total e ganham "Detalhar por fonte".
- **Ano com gráficos**: saldo guardado mês a mês (informado × projetado), sobra realizada × prevista nos meses fechados e gasto do ano por categoria.
- **Calendário** do mês com vencimentos de custos fixos (novo campo "Vence dia"), parcelas (com "Pagar") e recorrentes.
- **"Pode gastar hoje"** no Início: o que resta do orçamento de variáveis ÷ dias restantes (sem orçamento: o que sobra depois de fixos e dívidas).
- **Privacidade**: tocar no valor grande do Início esconde/mostra os valores; o Fechamento passou a respeitar "esconder valores".
- Exportação para o Claude: seções de recorrentes, orçamento por categoria, divididos em aberto e entradas por fonte.
- `core/`: `shared.ts`, `recurring.ts`, `search.ts`, `budget.ts`, `calendar.ts` e novas funções em `insights.ts`, todos com teste.
### Alterado
- **Esquema de dados v1 → v2, com migração automática** (no banco do aparelho e ao restaurar backup antigo): gasto ganha `createdAt`, `tags`, `shared`, `recurringId`, `externalId`; custo fixo ganha `dueDay`; fechamento ganha `incomeBySource`; configurações ganham `partnerName` e `categoryRules`; tabela nova `recurringExpenses`. Backup gerado na v1.4 não abre em versões anteriores.
- Gasto variável da sobra passa a contar só a parte do usuário nos gastos divididos.
- Atalho "Ver ano" do Início virou "Calendário" (o Ano continua na barra).

## [1.3.0] — 2026-12-01
### Adicionado
- **Barra inferior flutuante** com 4 abas de mesmo espaço (Início · Mês · Ano · Mais) e uma pílula que desliza até a aba ativa. Vibração leve ao trocar de aba.
- **Botão "+" separado da barra**, flutuando à direita acima dela; gira para "×" quando a folha de lançamento abre.
- **Ondinha de toque** (estilo Material) a partir do ponto tocado em botões, chips, atalhos, menu, teclado e abas (`src/ui/fx.ts`, um listener só no documento).
- **Transições com direção**: avançar entra pela direita, voltar pela esquerda; blocos da tela entram em cascata.
- **Cabeçalho que encolhe** ao rolar: fica fixo no topo, título menor e fundo desfocado.
- **Cor de destaque** (Configurações → Aparência): verde-água, azul, violeta, rosa ou laranja, nos temas claro e escuro. Troca de tema e de cor com revelação circular (View Transitions).
- **Custos fixos e Dívidas em cards recolhíveis**: o resumo mostra valor, divisão/teto ou parcelas pagas com barra de progresso; tocar abre o formulário com altura animada. Item novo já abre aberto.
- **Gastos: arrastar para a esquerda apaga** (com "Desfazer"); a lixeira continua como alternativa.
- **Folha de lançamento**: arrastar o topo para baixo fecha, o valor "pula" a cada dígito e uma animação de confirmação aparece ao lançar.
- **Início**: barra de dias restantes no mês no cartão principal.
- Boas-vindas redesenhada (ícone, três destaques). Avisos (toast) com ícone e entrada com mola.
### Alterado
- **Início simplificado**: saiu a linha "Fixos · Dívidas · Variáveis" do cartão principal, o botão de tema do cabeçalho (continua em Configurações → Aparência) e o atalho "Lançar gasto" (o "+" faz isso). Ficam 3 atalhos.
- Visual mais limpo: cartões sem borda e com mais respiro, botões primários em cor sólida.
### Corrigido
- **Botão voltar do Android** não fecha mais o app: fecha a folha de lançamento se estiver aberta, senão volta à tela/aba anterior; só sai do app a partir do Início (`@capacitor/app`, listener `backButton`).
### Observações
- **Esquema de dados inalterado (v1)**, sem migração. A cor de destaque fica no `localStorage` (`financas.ui`), junto do tema, fora do backup. `/core` não foi alterado.
- Tudo respeita "reduzir movimento" do sistema.

## [1.2.0] — 2026-11-30
### Adicionado
- Tema **Sistema / Claro / Escuro** (Configurações → Aparência, ou o botão no Início). Aplicado antes da 1ª pintura; acompanha a barra de status no APK (`@capacitor/status-bar`).
- **Esconder valores** (olho no Início ou em Configurações): mostra `R$ ••••` nas telas de resumo (Início, Gastos, Ano, gráficos).
- **Lançamento rápido**: botão "+" central na barra abre uma folha com teclado numérico próprio (centavos), categorias em chips, nota e data. Mostra na hora quantos meses de sobra uma compra grande representa.
- **Início redesenhado**: cartão principal com a sobra do mês (verde/vermelho), entradas × saídas, atalhos (Lançar, Fechar mês, Enviar pro Claude, Ano), progresso dos variáveis × orçado, últimos lançamentos, saldo guardado com linha (informado × projeção) e próximos vencimentos com botão "Pagar".
- **Gráficos em SVG próprio** (sem biblioteca): rosca de gastos por categoria (Gastos e Fechamento), barras da sobra mês a mês com os dois cenários (Ano), linha do saldo guardado (Início). Toque mostra o valor.
- **Alertas acionáveis**: ícone por gravidade e ação direta ("Marcar como paga", "Ver o mês", "Ver lançamento"…). O núcleo informa o alvo (`Alert.target`); a tela decide a ação.
- `core/insights.ts` (funções puras, com teste): parcelas a vencer, progresso dos variáveis, gastos por categoria (com agrupamento "Outras"), série do saldo guardado, lançamentos recentes.
- Microinterações: transição entre telas, números animados, toque com escala, vibração leve ao lançar/pagar (`@capacitor/haptics` no APK, `navigator.vibrate` no navegador), "Desfazer" ao apagar gasto, custo fixo ou dívida e ao pagar parcela. Tudo respeita "reduzir movimento".
- Fonte Inter variável embutida (offline), ícones SVG inline, skeleton no carregamento.
### Alterado
- Barra inferior: Início · Mês · **+** · Ano · Mais. O histórico de Gastos abre pelo Início ("Ver todos"), pelo Fechamento e por Mais; lista agrupada por dia.
- Apagar lançamento/custo/dívida não pede mais confirmação: apaga e oferece "Desfazer" por 5 s.
### Observações
- **Esquema de dados inalterado (v1)**, sem migração. Tema e "esconder valores" ficam no `localStorage` do aparelho (fora do backup).

## [1.1.0] — 2026-11-29
### Adicionado
- App Android nativo (APK) com Capacitor 8, embutindo o mesmo build web. Roda sem Chrome e 100% offline.
- Workflow `APK Android` (GitHub Actions): a cada push na `main` gera o APK assinado e publica em Releases (`financas.apk`); em PR só compila.
- Assinatura por secrets do repositório (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`); a chave não fica no código.
- Ícone adaptativo e splash do Android (`assets/` → `npx capacitor-assets generate --android`).
### Alterado
- Backup e "Enviar para o Claude" usam o menu de compartilhar nativo dentro do APK (o WebView não faz download de arquivo nem tem `navigator.share`).
- Service worker só é registrado no navegador (no APK os arquivos já estão dentro do app).
### Observações
- Esquema de dados inalterado (v1). Os dados do APK ficam separados dos da PWA no Chrome: para levar, exporte o backup na PWA e restaure no APK.

## [1.0.0] — 2026-11-28
### Adicionado
- PWA (React + TypeScript + Vite) instalável e 100% offline; dados em IndexedDB (Dexie). Esquema de dados v1.
- Telas: Início, Perfil e renda, Custos fixos, Dívidas, Gastos variáveis, Fechamento mensal, Ano (2 cenários lado a lado), Configurações.
- Núcleo `/core` com funções puras e testes (Vitest): INSS progressivo, IRRF com isenção até R$ 5.000 e redutor, 1º salário proporcional, salário pago em M+1, 13º em duas parcelas, PLR sem INSS com IR exclusivo, projeção mensal/anual, saldo projetado.
- Alertas como dados (`/rules/alerts.json`): sobra negativa, fixo acima do teto, variável acima da média, saldo caindo, parcela vencida, compra grande.
- "Enviar para o Claude" (Markdown ESTADO ATUAL, via compartilhar/área de transferência) atrás da interface `AnalysisProvider`.
- Backup/restauração em JSON com versão do esquema e migrações.
- Dados de exemplo na 1ª abertura.
