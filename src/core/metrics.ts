// Indicadores do mês e tendência (diagnóstico da v2). Mês fechado usa o realizado; aberto, o previsto.
// Funções puras; tudo em proporção da renda que entrou no caixa.
import { addMonths, monthOf } from './months';
import { round2, sum } from './money';
import { activeScenario, projectMonth, realizeMonth } from './projection';
import { fold } from './search';
import { myShare } from './shared';
import type { AppData, MonthKey } from './types';

export interface MonthIndicators {
  month: MonthKey;
  /** true = números do fechamento; false = previsão. */
  realized: boolean;
  income: number;
  out: number;
  surplus: number;
  /** Frações da renda (null quando a renda é 0). */
  savingRate: number | null;
  fixedPct: number | null;
  debtPct: number | null;
  variablePct: number | null;
}

const pct = (v: number, base: number) => (base > 0 ? Math.round((v / base) * 1000) / 1000 : null);

export function monthIndicators(data: AppData, month: MonthKey): MonthIndicators {
  const closing = data.closings.find((c) => c.month === month);
  const sc = activeScenario(data);
  const t = closing ? realizeMonth(data, sc, month, closing).totals : projectMonth(data, sc, month).totals;
  return {
    month,
    realized: !!closing,
    income: t.income,
    out: t.out,
    surplus: t.surplus,
    savingRate: pct(t.surplus, t.income),
    fixedPct: pct(t.fixed, t.income),
    debtPct: pct(t.debts, t.income),
    variablePct: pct(t.variable, t.income),
  };
}

/** Os `n` meses que terminam em `month` (mais antigo primeiro). */
export function indicatorSeries(data: AppData, month: MonthKey, n = 12): MonthIndicators[] {
  return Array.from({ length: n }, (_, i) => monthIndicators(data, addMonths(month, i - n + 1)));
}

/**
 * Inflação pessoal dos custos fixos: quanto o mesmo conjunto de fixos (realizado nos fechamentos) variou
 * entre o mês e 12 meses antes. Só entra custo com valor nos dois fechamentos. null = sem base de comparação.
 */
export function personalInflation(data: AppData, month: MonthKey, back = 12): { now: number; before: number; change: number } | null {
  const a = data.closings.find((c) => c.month === addMonths(month, -back));
  const b = data.closings.find((c) => c.month === month);
  if (!a || !b) return null;
  const ids = Object.keys(b.fixedRealized).filter((id) => a.fixedRealized[id] !== undefined && a.fixedRealized[id] > 0);
  if (!ids.length) return null;
  const before = sum(ids.map((id) => a.fixedRealized[id]));
  const now = sum(ids.map((id) => b.fixedRealized[id]));
  return { now, before, change: Math.round(((now - before) / before) * 1000) / 1000 };
}

export interface Leak {
  /** Descrição agrupada (nota ou categoria). */
  label: string;
  /** Média por mês no período. */
  monthly: number;
  count: number;
}

/**
 * "Vazamentos": gastos pequenos (abaixo de `under`) que se repetem. Agrupa por nota (ou categoria, sem nota)
 * nos `months` meses que terminam em `month` e devolve a média mensal, maiores primeiro.
 */
export function smallLeaks(data: AppData, month: MonthKey, under = 30, months = 3): { total: number; items: Leak[] } {
  const from = addMonths(month, -(months - 1));
  const groups = new Map<string, { label: string; total: number; count: number }>();
  for (const e of data.expenses) {
    const m = monthOf(e.date);
    const v = myShare(e);
    if (m < from || m > month || v <= 0 || v >= under) continue;
    const label = (e.note?.trim() || e.category).replace(/\s+/g, ' ');
    const key = fold(label);
    const g = groups.get(key) ?? { label, total: 0, count: 0 };
    g.total += v;
    g.count += 1;
    groups.set(key, g);
  }
  const items = [...groups.values()]
    .filter((g) => g.count >= 2)
    .map((g) => ({ label: g.label, monthly: round2(g.total / months), count: g.count }))
    .sort((a, b) => b.monthly - a.monthly);
  return { total: sum(items.map((i) => i.monthly)), items };
}

/** Horas de trabalho que um valor custa, pela renda líquida do mês ÷ 176 h (22 dias × 8 h). null sem renda. */
export function hoursOfWork(amount: number, monthlyIncome: number, hoursPerMonth = 176): number | null {
  if (monthlyIncome <= 0) return null;
  return Math.round((amount / (monthlyIncome / hoursPerMonth)) * 10) / 10;
}
