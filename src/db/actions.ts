import type { Closing, Debt, Expense, FixedCost, Profile, Scenario, Settings } from '../core/types';
import { db } from './db';

export const saveProfile = (p: Profile) => db.profile.put(p);
export const saveSettings = (s: Settings) => db.settings.put(s);
export const putFixed = (c: FixedCost) => db.fixedCosts.put(c);
export const deleteFixed = (id: string) => db.fixedCosts.delete(id);
export const putDebt = (d: Debt) => db.debts.put(d);
export const deleteDebt = (id: string) => db.debts.delete(id);
export const putExpense = (e: Expense) => db.expenses.put(e);
export const deleteExpense = (id: string) => db.expenses.delete(id);
export const putClosing = (c: Closing) => db.closings.put(c);
export const deleteClosing = (month: string) => db.closings.delete(month);
export const putScenario = (s: Scenario) => db.scenarios.put(s);
export const deleteScenario = (id: string) => db.scenarios.delete(id);
