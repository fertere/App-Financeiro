// Orçamento por categoria: gasto do mês × orçado, com estado para barra e alerta. Funções puras.
import { round2 } from './money';
import { variableBudgetsFor, variableSpendByCategory } from './projection';
import type { AppData, MonthKey } from './types';

export type BudgetState = 'ok' | 'near' | 'over';

export interface CategoryBudget {
  category: string;
  budget: number;
  spent: number;
  /** spent ÷ budget. */
  ratio: number;
  left: number;
  state: BudgetState;
}

/** Limite de "perto do teto" padrão (o alerta budget-near pode mudar nas configurações). */
export const DEFAULT_NEAR = 0.8;

export function budgetState(ratio: number, near = DEFAULT_NEAR): BudgetState {
  return ratio > 1 ? 'over' : ratio >= near ? 'near' : 'ok';
}

/** Categorias com orçamento > 0, na ordem das configurações. */
export function categoryBudgets(data: AppData, month: MonthKey, near = DEFAULT_NEAR): CategoryBudget[] {
  const spent = variableSpendByCategory(data, month);
  const budgets = variableBudgetsFor(data, month);
  return data.settings.categories
    .map((category) => ({ category, budget: budgets[category] ?? 0 }))
    .filter((x) => x.budget > 0)
    .map(({ category, budget }) => {
      const s = spent[category] ?? 0;
      const ratio = round2(s / budget);
      return { category, budget, spent: s, ratio, left: round2(budget - s), state: budgetState(ratio, near) };
    });
}
