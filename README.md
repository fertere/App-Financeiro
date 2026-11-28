# App de Finanças (v1)

PWA de planejamento financeiro pessoal: lançamentos, fechamento mensal (previsto × realizado), ano em cenários, alertas e exportação para análise no Claude. 100% offline, dados só no aparelho.

## Rodar
```bash
npm install
npm run dev        # desenvolvimento (abra o IP da máquina no celular, mesma rede: npm run dev -- --host)
npm test           # testes do núcleo
npm run build      # gera dist/ (site estático; publicar em qualquer hospedagem estática)
npm run preview    # serve o build localmente
```
Instalar no Android: abra o link publicado (HTTPS) no Chrome → menu → "Instalar app".

## Estrutura
```
src/core/      núcleo de cálculo: funções puras, sem React (payroll, projection, alerts, export, schema) + testes
src/rules/     regras como DADOS: tabela INSS/IR 2026, alertas, categorias
src/knowledge/ base de conhecimento (v3)
src/sample/    dados de exemplo da 1ª abertura
src/db/        IndexedDB (Dexie): tabelas e gravação
src/ui/        telas React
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
