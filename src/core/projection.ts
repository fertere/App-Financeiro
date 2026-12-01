import { round2, sum } from './money';
import { addMonths, inRange, monthDiff, monthOf, monthsOfYear, parseMonth } from './months';
import { plrNet, salaryPaidIn, thirteenth } from './payroll';
import { myShare } from './shared';
import type { AppData, Closing, Debt, FixedCost, MonthKey, Scenario } from './types';

export type IncomeKind = 'salary' | '13th' | 'plr' | 'recurring' | 'eventual';

export interface IncomeLine {
  key: string;
  label: string;
  kind: IncomeKind;
  amount: number;
}

export interface FixedLine {
  costId: string;
  name: string;
  /** Orçamento total do custo (teto, se houver). */
  budget: number;
  /** Fração que cabe ao usuário. */
  share: number;
  myBudget: number;
}

export interface DebtLine {
  debtId: string;
  name: string;
  /** 0-based */
  index: number;
  count: number;
  amount: number;
  paid: boolean;
}

export interface MonthTotals {
  income: number;
  fixed: number;
  debts: number;
  variable: number;
  out: number;
  surplus: number;
}

export interface MonthProjection {
  month: MonthKey;
  incomes: IncomeLine[];
  fixed: FixedLine[];
  debts: DebtLine[];
  variables: { category: string; budget: number }[];
  totals: MonthTotals;
}

export function fixedBudget(c: FixedCost): number {
  return round2(c.ceiling ?? c.amount);
}

export function fixedShare(c: FixedCost, scenario: Scenario, month: MonthKey): number {
  if (!scenario.applySplits) return 1;
  const s = c.split;
  if (s.kind === 'mine') return 1;
  if (s.since && month < s.since) return 1;
  return s.kind === 'half' ? 0.5 : Math.min(1, Math.max(0, s.myPct / 100));
}

export function debtInstallmentIn(d: Debt, month: MonthKey): number | null {
  const idx = monthDiff(d.startMonth, month);
  return idx >= 0 && idx < d.count ? idx : null;
}

export function incomesFor(data: AppData, scenario: Scenario, month: MonthKey): IncomeLine[] {
  const { profile, settings } = data;
  const tax = settings.tax;
  const lines: IncomeLine[] = [];

  const slip = salaryPaidIn(profile.clt, tax, month);
  if (slip) {
    const prop = slip.fraction < 1 ? ` (proporcional ${Math.round(slip.fraction * 30)}/30)` : '';
    lines.push({ key: 'salary', label: `Salário CLT${prop}`, kind: 'salary', amount: slip.net });
  }

  if (scenario.include13th) {
    const t = thirteenth(profile.clt, tax, parseMonth(month).year);
    if (t) {
      if (t.first.month === month && t.first.amount > 0)
        lines.push({ key: '13-1', label: '13º — 1ª parcela', kind: '13th', amount: t.first.amount });
      if (t.second.month === month)
        lines.push({ key: '13-2', label: '13º — 2ª parcela', kind: '13th', amount: t.second.amount });
    }
  }

  for (const r of profile.recurring) {
    if (inRange(month, r.startMonth, r.endMonth))
      lines.push({ key: `rec-${r.id}`, label: r.name, kind: 'recurring', amount: round2(r.amount) });
  }

  for (const e of profile.eventual) {
    if (e.month !== month) continue;
    if (e.kind === 'plr') {
      if (scenario.includePlr)
        lines.push({ key: `ev-${e.id}`, label: e.name, kind: 'plr', amount: plrNet(e.amount, tax).net });
    } else if (scenario.includeOtherEventual) {
      lines.push({ key: `ev-${e.id}`, label: e.name, kind: 'eventual', amount: round2(e.amount) });
    }
  }
  return lines;
}

/** Orçamento de variáveis do mês: o plano base zero do mês, se houver; senão o padrão das configurações. */
export function variableBudgetsFor(data: AppData, month: MonthKey): Record<string, number> {
  return data.budgetPlans?.find((p) => p.month === month)?.budgets ?? data.settings.variableBudgets;
}

export function projectMonth(data: AppData, scenario: Scenario, month: MonthKey): MonthProjection {
  const incomes = incomesFor(data, scenario, month);

  const fixed: FixedLine[] = data.fixedCosts
    .filter((c) => inRange(month, c.startMonth, c.endMonth))
    .map((c) => {
      const budget = fixedBudget(c);
      const share = fixedShare(c, scenario, month);
      return { costId: c.id, name: c.name, budget, share, myBudget: round2(budget * share) };
    });

  const debts: DebtLine[] = [];
  for (const d of data.debts) {
    const idx = debtInstallmentIn(d, month);
    if (idx !== null)
      debts.push({ debtId: d.id, name: d.name, index: idx, count: d.count, amount: round2(d.installment), paid: !!d.paid[idx] });
  }

  const budgets = variableBudgetsFor(data, month);
  const variables = data.settings.categories.map((category) => ({
    category,
    budget: round2(budgets[category] ?? 0),
  }));

  const income = sum(incomes.map((i) => i.amount));
  const fixedT = sum(fixed.map((f) => f.myBudget));
  const debtsT = sum(debts.map((d) => d.amount));
  const variable = sum(variables.map((v) => v.budget));
  const out = round2(fixedT + debtsT + variable);
  return {
    month,
    incomes,
    fixed,
    debts,
    variables,
    totals: { income, fixed: fixedT, debts: debtsT, variable, out, surplus: round2(income - out) },
  };
}

export interface YearProjection {
  year: number;
  scenario: Scenario;
  months: MonthProjection[];
  totals: MonthTotals;
}

export function projectYear(data: AppData, scenario: Scenario, year: number): YearProjection {
  const months = monthsOfYear(year).map((m) => projectMonth(data, scenario, m));
  const t = (k: keyof MonthTotals) => sum(months.map((m) => m.totals[k]));
  return {
    year,
    scenario,
    months,
    totals: { income: t('income'), fixed: t('fixed'), debts: t('debts'), variable: t('variable'), out: t('out'), surplus: t('surplus') },
  };
}

/** Realizado de um mês (usa o fechamento quando existe; senão, o previsto como base). */
export interface MonthRealized {
  month: MonthKey;
  income: number;
  fixed: { costId: string; name: string; total: number; mine: number; budget: number }[];
  debtsPaid: number;
  variableByCategory: Record<string, number>;
  totals: MonthTotals;
}

export function variableSpendByCategory(data: AppData, month: MonthKey): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of data.expenses) {
    if (monthOf(e.date) !== month) continue;
    out[e.category] = round2((out[e.category] ?? 0) + myShare(e));
  }
  return out;
}

export function realizeMonth(data: AppData, scenario: Scenario, month: MonthKey, closing?: Closing): MonthRealized {
  const p = projectMonth(data, scenario, month);
  const income = round2(closing ? closingIncome(closing) : p.totals.income);
  const fixed = p.fixed.map((f) => {
    const total = round2(closing?.fixedRealized[f.costId] ?? f.budget);
    return { costId: f.costId, name: f.name, total, mine: round2(total * f.share), budget: f.budget };
  });
  const debtsPaid = sum(p.debts.filter((d) => d.paid).map((d) => d.amount));
  const variableByCategory = variableSpendByCategory(data, month);
  const fixedT = sum(fixed.map((f) => f.mine));
  const variable = sum(Object.values(variableByCategory));
  const out = round2(fixedT + debtsPaid + variable);
  return {
    month,
    income,
    fixed,
    debtsPaid,
    variableByCategory,
    totals: { income, fixed: fixedT, debts: debtsPaid, variable, out, surplus: round2(income - out) },
  };
}

/** Total recebido num fechamento: soma por fonte quando informada; senão, o total digitado (v1). */
export function closingIncome(c: Pick<Closing, 'incomeRealized' | 'incomeBySource'>): number {
  const by = c.incomeBySource;
  return by && Object.keys(by).length > 0 ? sum(Object.values(by)) : round2(c.incomeRealized);
}

export function activeScenario(data: AppData): Scenario {
  return data.scenarios.find((s) => s.id === data.settings.activeScenarioId) ?? data.scenarios[0];
}

export function sortedClosings(data: AppData): Closing[] {
  return [...data.closings].sort((a, b) => a.month.localeCompare(b.month));
}

/** Último saldo guardado informado (ou o inicial). */
export function lastSavedBalance(data: AppData, beforeOrAt?: MonthKey): { month: MonthKey | null; value: number } {
  const list = sortedClosings(data).filter((c) => !beforeOrAt || c.month <= beforeOrAt);
  const last = list[list.length - 1];
  return last ? { month: last.month, value: last.savedBalance } : { month: null, value: data.settings.initialSavedBalance };
}

/**
 * Saldo guardado projetado no fim de cada mês: parte do último saldo informado antes do mês,
 * rende a taxa de referência e soma a sobra prevista. Meses fechados usam o saldo informado.
 */
export function projectSavings(data: AppData, scenario: Scenario, months: MonthKey[]): Record<MonthKey, number> {
  const out: Record<MonthKey, number> = {};
  if (months.length === 0) return out;
  const first = months[0];
  const closings = new Map(data.closings.map((c) => [c.month, c]));
  const anchor = lastSavedBalance(data, addMonths(first, -1));
  let balance = anchor.value;
  // Avança do mês seguinte ao último fechamento (ou do primeiro mês pedido) até o fim.
  let m = anchor.month ? addMonths(anchor.month, 1) : first;
  const last = months[months.length - 1];
  const r = data.settings.referenceYieldMonthly;
  while (m <= last) {
    const c = closings.get(m);
    balance = c ? c.savedBalance : round2(balance * (1 + r) + projectMonth(data, scenario, m).totals.surplus);
    if (m >= first) out[m] = balance;
    m = addMonths(m, 1);
  }
  return out;
}
