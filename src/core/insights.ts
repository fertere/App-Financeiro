// Resumos para os painéis (Início, gráficos). Funções puras sobre AppData, sem nada de interface.
import { round2, sum } from './money';
import { addMonths, monthOf } from './months';
import { activeScenario, lastSavedBalance, projectMonth, projectSavings, sortedClosings, variableSpendByCategory } from './projection';
import type { AppData, DateKey, Expense, MonthKey } from './types';

/** Data de vencimento de uma parcela (dia limitado a 28 para caber em qualquer mês, como nos alertas). */
export function installmentDueDate(startMonth: MonthKey, index: number, dueDay: number): DateKey {
  return `${addMonths(startMonth, index)}-${String(Math.min(dueDay, 28)).padStart(2, '0')}`;
}

export interface UpcomingInstallment {
  debtId: string;
  name: string;
  index: number;
  count: number;
  amount: number;
  due: DateKey;
  overdue: boolean;
}

/**
 * Parcelas não pagas que vencem até o fim do mês de `today` (inclui as vencidas de meses anteriores),
 * ordenadas por vencimento.
 */
export function upcomingInstallments(data: AppData, today: DateKey): UpcomingInstallment[] {
  const until = `${monthOf(today)}-31`;
  const out: UpcomingInstallment[] = [];
  for (const d of data.debts) {
    for (let i = 0; i < d.count; i++) {
      if (d.paid[i]) continue;
      const due = installmentDueDate(d.startMonth, i, d.dueDay);
      if (due > until) break;
      out.push({ debtId: d.id, name: d.name, index: i, count: d.count, amount: d.installment, due, overdue: today > due });
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
}

export interface VariableProgress {
  spent: number;
  budget: number;
  /** spent ÷ budget (0 quando não há orçamento). */
  ratio: number;
}

/** Gasto variável lançado no mês × orçamento de variáveis do mês. */
export function variableProgress(data: AppData, month: MonthKey): VariableProgress {
  const spent = sum(Object.values(variableSpendByCategory(data, month)));
  const budget = projectMonth(data, activeScenario(data), month).totals.variable;
  return { spent, budget, ratio: budget > 0 ? round2(spent / budget) : 0 };
}

export interface CategorySlice {
  category: string;
  value: number;
  /** Fração do total (0–1). */
  share: number;
  /** true para a fatia que agrupa as categorias menores. */
  other?: boolean;
}

/**
 * Gasto variável do mês por categoria, do maior para o menor. Acima de `maxSlices` fatias,
 * as menores viram uma fatia "Outras" (um gráfico de rosca não fica legível com muitas cores).
 */
export function categoryBreakdown(data: AppData, month: MonthKey, maxSlices = 5): CategorySlice[] {
  const entries = Object.entries(variableSpendByCategory(data, month))
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = sum(entries.map(([, v]) => v));
  if (total === 0) return [];
  const slice = (category: string, value: number, other?: boolean): CategorySlice => ({
    category,
    value,
    share: value / total,
    ...(other ? { other } : {}),
  });
  if (entries.length <= maxSlices) return entries.map(([c, v]) => slice(c, v));
  const head = entries.slice(0, maxSlices - 1).map(([c, v]) => slice(c, v));
  const rest = sum(entries.slice(maxSlices - 1).map(([, v]) => v));
  return [...head, slice('Outras', rest, true)];
}

export interface SavingsPoint {
  month: MonthKey;
  value: number;
  /** false = saldo informado num fechamento; true = projetado. */
  projected: boolean;
}

/**
 * Série do saldo guardado para o gráfico de linha do Início: até `past` fechamentos mais recentes
 * e a projeção dos `ahead` meses seguintes ao último fechamento (ou a partir do mês atual).
 */
export function savingsSeries(data: AppData, today: DateKey, past = 6, ahead = 6): SavingsPoint[] {
  const closings = sortedClosings(data).slice(-past);
  const points: SavingsPoint[] = closings.map((c) => ({ month: c.month, value: c.savedBalance, projected: false }));
  const last = lastSavedBalance(data);
  const start = last.month ? addMonths(last.month, 1) : monthOf(today);
  if (!last.month) points.push({ month: addMonths(start, -1), value: last.value, projected: false });
  const months = Array.from({ length: ahead }, (_, i) => addMonths(start, i));
  const proj = projectSavings(data, activeScenario(data), months);
  for (const m of months) points.push({ month: m, value: proj[m], projected: true });
  return points;
}

/** Lançamentos mais recentes (data desc.; empate pela ordem de inclusão inversa). */
export function recentExpenses(data: AppData, n = 3): Expense[] {
  return data.expenses
    .map((e, i) => ({ e, i }))
    .sort((a, b) => b.e.date.localeCompare(a.e.date) || b.i - a.i)
    .slice(0, n)
    .map((x) => x.e);
}
