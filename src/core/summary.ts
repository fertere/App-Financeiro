// Resumo do mês com destaques ("gastou 30% a mais em Transporte"). Funções puras.
// Usado pela notificação do resumo (v1.5) e pela tela de resumo (v1.7).
import { formatBRL, round2, sum } from './money';
import { addMonths, monthLabel } from './months';
import { activeScenario, projectMonth, realizeMonth, variableSpendByCategory } from './projection';
import type { AppData, MonthKey } from './types';

export type HighlightKind = 'categoryUp' | 'categoryDown' | 'surplusVsPlan' | 'topCategory' | 'newCategory';

export interface Highlight {
  kind: HighlightKind;
  text: string;
  /** Peso para ordenar (maior = mais relevante). */
  weight: number;
  category?: string;
  /** Variação relativa (0.3 = +30%). */
  change?: number;
}

export interface MonthSummary {
  month: MonthKey;
  income: number;
  out: number;
  surplus: number;
  plannedSurplus: number;
  /** true quando há fechamento (realizado informado); senão é previsto + lançamentos. */
  closed: boolean;
  variable: number;
  highlights: Highlight[];
}

/** Variação mínima (relativa e em R$) para virar destaque. */
export const SUMMARY_MIN_CHANGE = 0.3;
export const SUMMARY_MIN_DELTA = 50;

function avgPrev(data: AppData, month: MonthKey, n = 3): Record<string, number> {
  const acc: Record<string, number> = {};
  for (let i = 1; i <= n; i++) for (const [c, v] of Object.entries(variableSpendByCategory(data, addMonths(month, -i)))) acc[c] = (acc[c] ?? 0) + v;
  return Object.fromEntries(Object.entries(acc).map(([c, v]) => [c, round2(v / n)]));
}

function hasHistory(data: AppData, month: MonthKey): boolean {
  const prev = addMonths(month, -1);
  return data.expenses.some((e) => e.date.slice(0, 7) <= prev);
}

export function monthSummary(data: AppData, month: MonthKey): MonthSummary {
  const sc = activeScenario(data);
  const plan = projectMonth(data, sc, month);
  const closing = data.closings.find((c) => c.month === month);
  const real = realizeMonth(data, sc, month, closing);
  const spend = variableSpendByCategory(data, month);
  const avg = avgPrev(data, month);
  const hl: Highlight[] = [];

  if (hasHistory(data, month)) {
    for (const c of new Set([...Object.keys(spend), ...Object.keys(avg)])) {
      const now = spend[c] ?? 0;
      const base = avg[c] ?? 0;
      const delta = round2(now - base);
      if (base === 0) {
        if (now >= SUMMARY_MIN_DELTA) hl.push({ kind: 'newCategory', category: c, weight: now, text: `${c}: ${formatBRL(now)}, sem gasto nos 3 meses anteriores.` });
        continue;
      }
      const change = delta / base;
      if (Math.abs(change) >= SUMMARY_MIN_CHANGE && Math.abs(delta) >= SUMMARY_MIN_DELTA) {
        const pct = Math.round(Math.abs(change) * 100);
        hl.push(
          delta > 0
            ? { kind: 'categoryUp', category: c, change, weight: delta, text: `Gastou ${pct}% a mais em ${c} (${formatBRL(now)} × média de ${formatBRL(base)}).` }
            : { kind: 'categoryDown', category: c, change, weight: -delta * 0.8, text: `Gastou ${pct}% a menos em ${c} (${formatBRL(now)} × média de ${formatBRL(base)}).` },
        );
      }
    }
  }

  const top = Object.entries(spend).sort((a, b) => b[1] - a[1])[0];
  const variable = sum(Object.values(spend));
  if (top && variable > 0) hl.push({ kind: 'topCategory', category: top[0], weight: 1, text: `Maior gasto variável: ${top[0]}, ${formatBRL(top[1])} (${Math.round((top[1] / variable) * 100)}%).` });

  if (closing) {
    const d = round2(real.totals.surplus - plan.totals.surplus);
    if (Math.abs(d) >= 1)
      hl.push({ kind: 'surplusVsPlan', weight: Math.abs(d) + 1000, text: `Sobra de ${formatBRL(real.totals.surplus)}: ${formatBRL(Math.abs(d))} ${d > 0 ? 'acima' : 'abaixo'} do previsto.` });
  }

  return {
    month,
    income: real.totals.income,
    out: real.totals.out,
    surplus: real.totals.surplus,
    plannedSurplus: plan.totals.surplus,
    closed: !!closing,
    variable,
    highlights: hl.sort((a, b) => b.weight - a.weight),
  };
}

/** Texto curto para notificação: título + até 2 destaques. */
export function summaryNotification(s: MonthSummary): { title: string; body: string } {
  const lines = s.highlights.slice(0, 2).map((h) => h.text);
  return {
    title: `Resumo de ${monthLabel(s.month)}`,
    body: lines.length ? lines.join(' ') : `Gasto variável de ${formatBRL(s.variable)}. Feche o mês para ver o realizado.`,
  };
}

export interface CategoryCompare {
  category: string;
  now: number;
  /** Média dos 3 meses anteriores. */
  avg: number;
  delta: number;
}

/** Cada categoria do mês contra a média dos 3 meses anteriores (maiores diferenças primeiro). */
export function categoryComparison(data: AppData, month: MonthKey): CategoryCompare[] {
  const spend = variableSpendByCategory(data, month);
  const avg = avgPrev(data, month);
  return [...new Set([...Object.keys(spend), ...Object.keys(avg)])]
    .map((category) => {
      const now = spend[category] ?? 0;
      const a = avg[category] ?? 0;
      return { category, now, avg: a, delta: round2(now - a) };
    })
    .filter((c) => c.now || c.avg)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}
