# Changelog

Formato: [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versão do app em semver; esquema de dados versionado à parte (`SCHEMA_VERSION`).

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
