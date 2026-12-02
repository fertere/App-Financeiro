# App de Finanças

PWA de planejamento financeiro pessoal: lançamentos, fechamento mensal (previsto × realizado), ano em cenários, alertas e exportação para análise no Claude. 100% offline, dados só no aparelho.

## Rodar
```bash
npm install
npm run dev        # desenvolvimento (abra o IP da máquina no celular, mesma rede: npm run dev -- --host)
npm test           # testes do núcleo (Vitest)
npm run e2e        # testes de tela (Playwright; rode `npm run build` antes)
npm run build      # gera dist/ (site estático; publicar em qualquer hospedagem estática)
npm run preview    # serve o build localmente
```
### Android (APK)
O workflow `APK Android` gera o APK a cada push na `main` e publica em **Releases**:
https://github.com/fertere/App-Financeiro/releases/latest/download/financas.apk
No celular: baixe, toque no arquivo e permita "instalar apps desconhecidos" para o navegador/gerenciador de arquivos.
Atualizar = instalar o APK novo por cima (mesma chave, os dados ficam).

Assinatura: secrets do repositório `ANDROID_KEYSTORE_BASE64` (keystore em base64, alias `financas`) e
`ANDROID_KEYSTORE_PASSWORD`. Sem eles o APK sai com chave de debug descartável, que não atualiza por cima.
**Não perca a keystore**: sem ela não há como atualizar o app instalado sem desinstalar.

Localmente (precisa Android SDK + JDK 21):
```bash
npm run android                      # build web + copia para android/
cd android && ./gradlew assembleRelease
```
Ícones/splash: edite `assets/` e rode `npx capacitor-assets generate --android`.

### PWA
Também dá para usar pelo navegador: abra o link publicado (HTTPS) no Chrome → menu → "Instalar app".
Os dados da PWA e do APK são separados; use backup/restauração para passar de um para o outro.

## Estrutura
```
e2e/           testes de tela ponta a ponta (Playwright, celular emulado, relógio fixo)
src/core/      núcleo de cálculo: funções puras, sem React (payroll, projection, alerts, export, schema) + testes
src/rules/     regras como DADOS: tabela INSS/IR 2026, alertas, categorias
src/knowledge/ base de conhecimento (v3)
src/sample/    dados de exemplo da 1ª abertura
src/db/        IndexedDB (Dexie): tabelas e gravação
src/ui/        telas React (platform.ts: diferenças navegador × APK; prefs.ts: tema e esconder valores no localStorage;
               charts.tsx: gráficos SVG; icons.tsx: ícones inline; QuickAdd.tsx: folha de lançamento rápido)
android/       projeto nativo Capacitor (gerado; ajustados build.gradle e res/)
```

## Decisões e suposições da v1
- Dinheiro em `number` (reais) com arredondamento a centavos em cada etapa do holerite (`round2`).
- 1º salário: dias = do dia de início ao fim do mês (limitado a 30), ÷ 30. Início 07/12 → 25/30.
- Desconto do VR proporcional aos dias no 1º mês; plano de saúde integral.
- IR: base = bruto − INSS; zero até R$ 5.000; redutor de transição até R$ 7.350 (a − b × renda); acima, tabela cheia. Mesmo cálculo no 13º.
- PLR: tabela exclusiva (isenta até R$ 7.640,80). Mês da PLR de exemplo em ago/27, marcado "a confirmar".
- Divisão 50/50 é regra do custo fixo; o cenário decide se a divisão vale ("Sozinho" ignora).
- Alerta de variável acima da média só roda com 3 meses de histórico no app.
- Parcela é "vencida" depois do dia de vencimento do mês dela.

## Mudar o formato dos dados
Incremente `SCHEMA_VERSION` (`src/core/schema.ts`), adicione a migração em `MIGRATIONS`, uma nova `version()` em `src/db/db.ts` e um teste.
