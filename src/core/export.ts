import { evaluateAlerts } from './alerts';
import { formatBRL, round2 } from './money';
import { monthLabel, monthOf, parseMonth } from './months';
import { payslip, thirteenth } from './payroll';
import { categoryBudgets } from './budget';
import { activeScenario, fixedBudget, lastSavedBalance, projectMonth, projectYear, realizeMonth, sortedClosings } from './projection';
import { settlement } from './shared';
import { netWorthAt } from './netWorth';
import { monthSummary } from './summary';
import type { AppData, DateKey, SplitRule } from './types';
import { goalStatus } from './goals';
import { monthIndicators } from './metrics';

/**
 * Análise fica atrás desta interface. v1: exportar texto para colar no Claude.
 * Futuro: um provider que chama um servidor próprio (a chave de API nunca fica no app).
 */
export interface AnalysisProvider {
  id: string;
  label: string;
  run(data: AppData, today: DateKey): Promise<AnalysisResult>;
}

export type AnalysisResult = { kind: 'export'; markdown: string } | { kind: 'analysis'; markdown: string };

const pct = (v: number) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;

function splitText(s: SplitRule): string {
  const since = 'since' in s && s.since ? ` a partir de ${monthLabel(s.since)}` : '';
  if (s.kind === 'mine') return '100% meu';
  if (s.kind === 'half') return `50/50${since}`;
  return `${s.myPct}% meu${since}`;
}

/** Gera o Markdown no formato "ESTADO ATUAL" usado no projeto de análise. */
export function buildStateMarkdown(data: AppData, today: DateKey): string {
  const { profile, settings } = data;
  const sc = activeScenario(data);
  const month = monthOf(today);
  const year = parseMonth(month).year;
  const L: string[] = [];
  const saved = lastSavedBalance(data);

  L.push(`# ESTADO ATUAL — ${today.split('-').reverse().join('/')}`);
  L.push('');
  L.push(`_Gerado pelo app de finanças (cenário ativo: ${sc.name})._`);
  L.push('');

  L.push('## Saldo guardado');
  L.push(`- ${formatBRL(saved.value)}${saved.month ? ` (fechamento de ${monthLabel(saved.month)})` : ' (saldo inicial informado)'}`);
  L.push('');

  const nw = netWorthAt(data, month);
  L.push('## Patrimônio líquido');
  L.push(`- ${formatBRL(nw.point.net)} (tem ${formatBRL(nw.point.assets)}, deve ${formatBRL(nw.point.liabilities)}).`);
  for (const l of nw.lines) L.push(`  - ${l.kind === 'asset' ? 'Tem' : 'Deve'}: ${l.name} ${formatBRL(l.value)}`);
  L.push('');

  L.push('## Renda');
  const clt = profile.clt;
  if (clt.enabled) {
    const p = payslip(clt, settings.tax, month);
    L.push(`- CLT: bruto ${formatBRL(clt.grossSalary)}, início ${clt.startDate.split('-').reverse().join('/')}; líquido cheio ${formatBRL(p.net)} (salário do mês cai no mês seguinte).`);
    const t = thirteenth(clt, settings.tax, year);
    if (t) L.push(`- 13º ${year}: ${t.avos}/12 avos; 1ª parcela ${formatBRL(t.first.amount)} em ${monthLabel(t.first.month)}, 2ª ${formatBRL(t.second.amount)} em ${monthLabel(t.second.month)}.`);
  }
  for (const r of profile.recurring)
    L.push(`- ${r.name}: ${formatBRL(r.amount)}/mês${r.startMonth ? ` desde ${monthLabel(r.startMonth)}` : ''}${r.endMonth ? ` até ${monthLabel(r.endMonth)}` : ''}.`);
  for (const e of profile.eventual)
    L.push(`- ${e.name}: ${formatBRL(e.amount)} em ${monthLabel(e.month)}${e.confirmed ? '' : ' (a confirmar)'}.`);
  for (const b of profile.benefits) L.push(`- Benefício fora do caixa — ${b.name}: ${formatBRL(b.monthlyValue)}/mês.`);
  L.push('');

  if (clt.enabled) {
    const p = payslip(clt, settings.tax, month);
    L.push('## Descontos');
    L.push(`- INSS: ${formatBRL(p.inss)}`);
    L.push(`- IR: ${formatBRL(p.irrf)}`);
    if (p.healthPlan) L.push(`- Plano de saúde: ${formatBRL(p.healthPlan)}`);
    if (clt.mealVoucherDiscountPct) L.push(`- VR: ${pct(clt.mealVoucherDiscountPct)} de ${formatBRL(clt.mealVoucherMonthly)} = ${formatBRL(p.mealVoucherDiscount)}`);
    for (const o of p.other) L.push(`- ${o.name}: ${formatBRL(o.amount)}`);
    L.push('');
  }

  L.push('## Custos fixos');
  for (const c of data.fixedCosts) {
    const range = c.ceiling ? ` (faixa ${formatBRL(c.rangeMin ?? 0)}–${formatBRL(c.ceiling)}, orçado no teto)` : '';
    L.push(`- ${c.name}: ${formatBRL(fixedBudget(c))}${range}; divisão: ${splitText(c.split)}.`);
  }
  L.push('');

  if (data.recurringExpenses.length) {
    L.push('## Gastos recorrentes');
    for (const r of data.recurringExpenses)
      L.push(`- ${r.note || r.category} (${r.category}): ${formatBRL(r.amount)} todo dia ${r.day}${r.endMonth ? ` até ${monthLabel(r.endMonth)}` : ''}.`);
    L.push('');
  }

  const budgets = categoryBudgets(data, month);
  if (budgets.length) {
    L.push(`## Orçamento por categoria (${monthLabel(month)})`);
    for (const b of budgets) L.push(`- ${b.category}: ${formatBRL(b.spent)} de ${formatBRL(b.budget)} (${Math.round(b.ratio * 100)}%).`);
    L.push('');
  }

  const st = settlement(data.expenses);
  if (st.open.length) {
    const who = settings.partnerName.trim() || 'a outra pessoa';
    L.push('## Gastos divididos em aberto');
    L.push(`- ${st.open.length} gasto(s); ${st.net >= 0 ? `${who} deve ${formatBRL(st.net)} ao usuário` : `o usuário deve ${formatBRL(-st.net)} a ${who}`}.`);
    L.push('');
  }

  L.push('## Dívida');
  if (data.debts.length === 0) L.push('- Nenhuma.');
  for (const d of data.debts) {
    const paid = d.paid.filter(Boolean).length;
    L.push(`- ${d.name}: ${d.count} × ${formatBRL(d.installment)} desde ${monthLabel(d.startMonth)}; ${paid} paga(s), restam ${formatBRL(round2((d.count - paid) * d.installment))}.`);
  }
  L.push('');

  if (data.goals.length) {
    L.push('## Metas');
    for (const g of data.goals) {
      const s = goalStatus(g, month);
      const prazo = g.targetMonth ? ` até ${monthLabel(g.targetMonth)}` : ' (sem prazo)';
      const ritmo = s.done ? 'atingida' : s.perMonth !== null ? `pede ${formatBRL(s.perMonth)}/mês${s.late ? ', prazo vencido' : ''}` : s.etaMonths !== null ? `~${s.etaMonths} meses no ritmo atual` : 'sem ritmo ainda';
      L.push(`- ${g.name}: ${formatBRL(s.saved)} de ${formatBRL(g.target)}${prazo}; ${ritmo}.`);
    }
    L.push('');
  }

  {
    const i = monthIndicators(data, month);
    const p = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`);
    L.push(`## Indicadores (${monthLabel(month)}, ${i.realized ? 'realizado' : 'previsto'})`);
    L.push(`- Taxa de poupança ${p(i.savingRate)}; fixos ${p(i.fixedPct)}, dívidas ${p(i.debtPct)}, variáveis ${p(i.variablePct)} da renda.`);
    L.push('');
  }

  L.push(`## Projeção ${year} (por cenário)`);
  L.push('| Cenário | Entra | Sai | Sobra |');
  L.push('|---|---:|---:|---:|');
  for (const s of data.scenarios) {
    const y = projectYear(data, s, year);
    L.push(`| ${s.name} | ${formatBRL(y.totals.income)} | ${formatBRL(y.totals.out)} | ${formatBRL(y.totals.surplus)} |`);
  }
  L.push('');

  L.push('## Fechamentos');
  const closings = sortedClosings(data);
  if (closings.length === 0) L.push('- Nenhum mês fechado ainda.');
  else {
    L.push('| Mês | Entrou | Saiu | Sobra | Saldo guardado | Observação |');
    L.push('|---|---:|---:|---:|---:|---|');
    for (const c of closings) {
      const r = realizeMonth(data, sc, c.month, c);
      L.push(`| ${monthLabel(c.month)} | ${formatBRL(r.totals.income)} | ${formatBRL(r.totals.out)} | ${formatBRL(r.totals.surplus)} | ${formatBRL(c.savedBalance)} | ${c.note.replace(/\|/g, '/').replace(/\n/g, ' ')} |`);
    }
    const detailed = closings.filter((c) => c.incomeBySource && Object.values(c.incomeBySource).some((v) => v));
    if (detailed.length) {
      L.push('');
      L.push('Entradas por fonte:');
      for (const c of detailed) {
        const labels = new Map(projectMonth(data, sc, c.month).incomes.map((i) => [i.key, i.label]));
        const parts = Object.entries(c.incomeBySource!)
          .filter(([, v]) => v)
          .map(([k, v]) => `${k === 'extra' ? 'Outras entradas' : labels.get(k) ?? k} ${formatBRL(v)}`);
        L.push(`- ${monthLabel(c.month)}: ${parts.join('; ')}.`);
      }
    }
  }
  L.push('');

  const last = closings.at(-1);
  if (last) {
    const hl = monthSummary(data, last.month).highlights;
    if (hl.length) {
      L.push(`## Destaques de ${monthLabel(last.month)}`);
      for (const h of hl) L.push(`- ${h.text}`);
      L.push('');
    }
  }

  const alerts = evaluateAlerts(data, today);
  if (alerts.length) {
    L.push('## Alertas ativos');
    for (const a of alerts) L.push(`- ${a.title}: ${a.message}`);
    L.push('');
  }

  L.push('## A confirmar');
  const toConfirm = [...profile.toConfirm, ...profile.eventual.filter((e) => !e.confirmed).map((e) => `${e.name} (${monthLabel(e.month)}, ${formatBRL(e.amount)})`)];
  if (!toConfirm.some((x) => x.trim())) L.push('- Nada pendente.');
  for (const t of [...new Set(toConfirm.filter((x) => x.trim()))]) L.push(`- ${t}`);
  L.push('');

  L.push('## Decisões');
  if (!profile.decisions.some((x) => x.trim())) L.push('- Nenhuma registrada.');
  for (const d of profile.decisions.filter((x) => x.trim())) L.push(`- ${d}`);
  L.push('');
  return L.join('\n');
}

export const exportProvider: AnalysisProvider = {
  id: 'export',
  label: 'Enviar para o Claude',
  async run(data, today) {
    return { kind: 'export', markdown: buildStateMarkdown(data, today) };
  },
};
