# Changelog

Formato: [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versão do app em semver; esquema de dados versionado à parte (`SCHEMA_VERSION`).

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
