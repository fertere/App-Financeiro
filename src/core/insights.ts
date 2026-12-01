// Resumos para os painéis (Início, gráficos). Funções puras sobre AppData, sem nada de interface.
import { round2, sum } from './money';
import { addMonths, daysInMonth, monthOf, monthsOfYear } from './months';
import { activeScenario, lastSavedBalance, projectMonth, projectSavings, realizeMonth, sortedClosings, variableSpendByCategory } from './projection';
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

/** Lançamentos mais recentes (data desc.; empate por createdAt e depois pela ordem de inclusão inversa). */
export function recentExpenses(data: AppData, n = 3): Expense[] {
  return data.expenses
    .map((e, i) => ({ e, i }))
    .sort((a, b) => b.e.date.localeCompare(a.e.date) || (b.e.createdAt ?? '').localeCompare(a.e.createdAt ?? '') || b.i - a.i)
    .slice(0, n)
    .map((x) => x.e);
}

export interface QuickPick {
  category: string;
  amount: number;
  note?: string;
  /** Quantas vezes apareceu na janela. */
  uses: number;
}

/**
 * Atalhos do lançamento rápido: combinações (categoria, valor, nota) mais repetidas nos últimos
 * `days` dias; empate pela mais recente. Lançamentos de recorrentes ficam de fora (já são automáticos).
 */
export function quickPicks(data: AppData, today: DateKey, n = 6, days = 90): QuickPick[] {
  const since = shiftDate(today, -days);
  const map = new Map<string, QuickPick & { last: string }>();
  for (const e of data.expenses) {
    if (e.recurringId || e.date < since || e.date > today) continue;
    const note = e.note?.trim() || undefined;
    const key = `${e.category}|${e.amount}|${(note ?? '').toLowerCase()}`;
    const cur = map.get(key);
    const stamp = `${e.date}${e.createdAt ?? ''}`;
    if (cur) {
      cur.uses++;
      if (stamp > cur.last) cur.last = stamp;
    } else map.set(key, { category: e.category, amount: e.amount, note, uses: 1, last: stamp });
  }
  return [...map.values()]
    .sort((a, b) => b.uses - a.uses || b.last.localeCompare(a.last))
    .slice(0, n)
    .map(({ last: _last, ...p }) => p);
}

/** Categorias ordenadas pelo uso nos últimos `days` dias (as sem uso mantêm a ordem das configurações). */
export function categoriesByUse(data: AppData, today: DateKey, days = 60): string[] {
  const since = shiftDate(today, -days);
  const n = new Map<string, number>();
  for (const e of data.expenses) if (e.date >= since && e.date <= today) n.set(e.category, (n.get(e.category) ?? 0) + 1);
  const order = data.settings.categories;
  return [...order].sort((a, b) => (n.get(b) ?? 0) - (n.get(a) ?? 0) || order.indexOf(a) - order.indexOf(b));
}

function shiftDate(d: DateKey, days: number): DateKey {
  const [y, m, dd] = d.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, dd + days));
  return t.toISOString().slice(0, 10);
}

export interface DailyAllowance {
  /** Quanto dá para gastar por dia até o fim do mês (pode ser 0). */
  perDay: number;
  /** Total que ainda cabe no mês. */
  remaining: number;
  /** Dias restantes contando hoje. */
  daysLeft: number;
  /**
   * 'budget': cabe no orçamento de variáveis (a sobra prevista fica intacta).
   * 'surplus': não há orçamento; usar tudo zera a sobra do mês.
   */
  basis: 'budget' | 'surplus';
}

/** "Pode gastar hoje": o que sobra para variáveis no mês ÷ dias restantes. */
export function dailyAllowance(data: AppData, today: DateKey): DailyAllowance {
  const month = monthOf(today);
  const p = projectMonth(data, activeScenario(data), month);
  const spent = sum(Object.values(variableSpendByCategory(data, month)));
  const daysLeft = daysInMonth(month) - Number(today.slice(8)) + 1;
  const basis = p.totals.variable > 0 ? 'budget' : 'surplus';
  const pool = basis === 'budget' ? p.totals.variable : p.totals.income - p.totals.fixed - p.totals.debts;
  const remaining = round2(Math.max(0, pool - spent));
  return { perDay: daysLeft > 0 ? round2(remaining / daysLeft) : 0, remaining, daysLeft, basis };
}

export interface YearMonthPoint {
  month: MonthKey;
  planned: number;
  /** Sobra realizada (só meses fechados). */
  realized: number | null;
  /** Saldo guardado: informado (fechado) ou projetado. */
  saved: number;
  savedProjected: boolean;
}

/** Série do ano para os gráficos: sobra prevista × realizada e saldo guardado mês a mês. */
export function yearSeries(data: AppData, year: number): YearMonthPoint[] {
  const sc = activeScenario(data);
  const months = monthsOfYear(year);
  const sav = projectSavings(data, sc, months);
  const closings = new Map(data.closings.map((c) => [c.month, c]));
  return months.map((m) => {
    const c = closings.get(m);
    return {
      month: m,
      planned: projectMonth(data, sc, m).totals.surplus,
      realized: c ? realizeMonth(data, sc, m, c).totals.surplus : null,
      saved: sav[m],
      savedProjected: !c,
    };
  });
}

/** Gasto variável do ano por categoria (parte do usuário), do maior para o menor. */
export function yearCategoryTotals(data: AppData, year: number, maxSlices = 6): CategorySlice[] {
  const totals: Record<string, number> = {};
  for (const m of monthsOfYear(year)) for (const [c, v] of Object.entries(variableSpendByCategory(data, m))) totals[c] = round2((totals[c] ?? 0) + v);
  return slicesOf(totals, maxSlices);
}

function slicesOf(totals: Record<string, number>, maxSlices: number): CategorySlice[] {
  const entries = Object.entries(totals).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = sum(entries.map(([, v]) => v));
  if (total === 0) return [];
  if (entries.length <= maxSlices) return entries.map(([category, value]) => ({ category, value, share: value / total }));
  const head = entries.slice(0, maxSlices - 1).map(([category, value]) => ({ category, value, share: value / total }));
  const rest = sum(entries.slice(maxSlices - 1).map(([, v]) => v));
  return [...head, { category: 'Outras', value: rest, share: rest / total, other: true }];
}
