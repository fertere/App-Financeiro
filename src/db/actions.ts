import { uid } from '../core/defaults';
import { dueRecurring } from '../core/recurring';
import type { BudgetPlan, Goal, NetWorthItem, Closing, Debt, Expense, FixedCost, Profile, RecurringExpense, Scenario, Settings } from '../core/types';
import { db } from './db';

export const saveProfile = (p: Profile) => db.profile.put(p);
export const saveSettings = (s: Settings) => db.settings.put(s);
export const putFixed = (c: FixedCost) => db.fixedCosts.put(c);
export const deleteFixed = (id: string) => db.fixedCosts.delete(id);
export const putDebt = (d: Debt) => db.debts.put(d);
export const deleteDebt = (id: string) => db.debts.delete(id);
/** Grava um gasto; carimba `createdAt` na inclusão (ordem dos lançamentos do mesmo dia). */
export const putExpense = (e: Expense) => db.expenses.put({ ...e, createdAt: e.createdAt ?? new Date().toISOString() });
export const putExpenses = (list: Expense[]) => db.expenses.bulkPut(list);
export const deleteExpense = (id: string) => db.expenses.delete(id);
export const putClosing = (c: Closing) => db.closings.put(c);
export const deleteClosing = (month: string) => db.closings.delete(month);
export const putScenario = (s: Scenario) => db.scenarios.put(s);
export const deleteScenario = (id: string) => db.scenarios.delete(id);
export const putRecurring = (r: RecurringExpense) => db.recurringExpenses.put(r);
export const deleteRecurring = (id: string) => db.recurringExpenses.delete(id);
export const putBudgetPlan = (p: BudgetPlan) => db.budgetPlans.put(p);
export const deleteBudgetPlan = (month: string) => db.budgetPlans.delete(month);
export const putNetWorthItem = (i: NetWorthItem) => db.netWorthItems.put(i);
export const deleteNetWorthItem = (id: string) => db.netWorthItems.delete(id);
export const putGoal = (g: Goal) => db.goals.put(g);
export const deleteGoal = (id: string) => db.goals.delete(id);

/**
 * Lança os gastos recorrentes devidos até `today` (idempotente). Roda numa transação lendo do
 * banco, para duas abas abertas não gerarem o mesmo mês duas vezes. Retorna quantos lançou.
 */
export async function runRecurring(today: string): Promise<number> {
  return db.transaction('rw', db.recurringExpenses, db.expenses, async () => {
    const list = await db.recurringExpenses.toArray();
    const run = dueRecurring(list, today, uid);
    if (run.expenses.length) await db.expenses.bulkPut(run.expenses);
    if (run.updated.length) await db.recurringExpenses.bulkPut(run.updated);
    return run.expenses.length;
  });
}
