// Orçamento base zero: renda prevista − fixos − parcelas − variáveis − guardar = 0. Funções puras.
import { round2, sum } from './money';
import { activeScenario, projectMonth, variableBudgetsFor } from './projection';
import type { AppData, BudgetPlan, MonthKey } from './types';

export interface ZeroBasedView {
  month: MonthKey;
  income: number;
  fixed: number;
  debts: number;
  /** Orçamento por categoria (do plano do mês ou o padrão). */
  budgets: { category: string; budget: number }[];
  variable: number;
  saving: number;
  /** Renda ainda sem destino (> 0) ou destinada a mais do que entra (< 0). Meta: 0. */
  unassigned: number;
  /** true quando o mês tem plano próprio. */
  hasPlan: boolean;
}

export function zeroBased(data: AppData, month: MonthKey): ZeroBasedView {
  const p = projectMonth(data, activeScenario(data), month);
  const plan = data.budgetPlans.find((x) => x.month === month);
  const b = variableBudgetsFor(data, month);
  const budgets = data.settings.categories.map((category) => ({ category, budget: round2(b[category] ?? 0) }));
  const variable = sum(budgets.map((x) => x.budget));
  const saving = round2(plan?.saving ?? 0);
  return {
    month,
    income: p.totals.income,
    fixed: p.totals.fixed,
    debts: p.totals.debts,
    budgets,
    variable,
    saving,
    unassigned: round2(p.totals.income - p.totals.fixed - p.totals.debts - variable - saving),
    hasPlan: !!plan,
  };
}

/** Plano inicial do mês: copia o do mês anterior (se houver) ou o padrão, e põe o resto em "guardar". */
export function startPlan(data: AppData, month: MonthKey, from?: BudgetPlan): BudgetPlan {
  const budgets = { ...(from?.budgets ?? data.settings.variableBudgets) };
  const base: BudgetPlan = { month, budgets, saving: 0 };
  const v = zeroBased({ ...data, budgetPlans: [...data.budgetPlans.filter((p) => p.month !== month), base] }, month);
  return { ...base, saving: Math.max(0, v.unassigned) };
}

/** Joga o que falta distribuir em "guardar" (ou tira de lá, sem deixar negativo). */
export function assignRestToSaving(plan: BudgetPlan, view: ZeroBasedView): BudgetPlan {
  return { ...plan, saving: Math.max(0, round2(plan.saving + view.unassigned)) };
}
