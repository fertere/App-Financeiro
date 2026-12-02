import Dexie, { type EntityTable } from 'dexie';
import type { AppData, BudgetPlan, Closing, Debt, Expense, FixedCost, Goal, NetWorthItem, Profile, RecurringExpense, Scenario, Settings } from '../core/types';
import { V2 } from '../core/schema';

/**
 * Banco local (IndexedDB) via Dexie. Cada coleção é uma tabela; perfil e configurações são
 * documentos únicos (id 'main').
 * Mudou o formato? Crie `this.version(N+1).stores(...).upgrade(tx => ...)` aqui, reaproveitando
 * a mesma migração de core/schema.ts, e incremente SCHEMA_VERSION. A versão do Dexie = SCHEMA_VERSION.
 */
class FinanceDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  fixedCosts!: EntityTable<FixedCost, 'id'>;
  debts!: EntityTable<Debt, 'id'>;
  expenses!: EntityTable<Expense, 'id'>;
  closings!: EntityTable<Closing, 'month'>;
  scenarios!: EntityTable<Scenario, 'id'>;
  recurringExpenses!: EntityTable<RecurringExpense, 'id'>;
  budgetPlans!: EntityTable<BudgetPlan, 'month'>;
  netWorthItems!: EntityTable<NetWorthItem, 'id'>;
  goals!: EntityTable<Goal, 'id'>;

  constructor() {
    super('app-financeiro');
    this.version(1).stores({
      profile: 'id',
      settings: 'id',
      fixedCosts: 'id',
      debts: 'id',
      expenses: 'id, date, category',
      closings: 'month',
      scenarios: 'id',
    });
    // v2: gastos recorrentes; campos novos em gastos, custos fixos e configurações (core/schema.ts → V2).
    this.version(2)
      .stores({ recurringExpenses: 'id', expenses: 'id, date, category, externalId' })
      .upgrade(async (tx) => {
        await tx.table('expenses').toCollection().modify((e: Record<string, unknown>) => void Object.assign(e, V2.expense(e)));
        await tx.table('fixedCosts').toCollection().modify((c: Record<string, unknown>) => void Object.assign(c, V2.fixedCost(c)));
        await tx.table('settings').toCollection().modify((x: Record<string, unknown>) => void Object.assign(x, V2.settings(x)));
      });
    // v3: orçamento base zero por mês e patrimônio (tabelas novas; nada a converter).
    this.version(3).stores({ budgetPlans: 'month', netWorthItems: 'id' });
    // v4: metas (tabela nova; nada a converter).
    this.version(4).stores({ goals: 'id' });
  }
}

export const db = new FinanceDB();

const COLLECTIONS = ['fixedCosts', 'debts', 'expenses', 'closings', 'scenarios', 'recurringExpenses', 'budgetPlans', 'netWorthItems', 'goals'] as const;

export async function loadAll(): Promise<AppData | null> {
  const [profile, settings, fixedCosts, debts, expenses, closings, scenarios, recurringExpenses, budgetPlans, netWorthItems, goals] = await Promise.all([
    db.profile.get('main'),
    db.settings.get('main'),
    db.fixedCosts.toArray(),
    db.debts.toArray(),
    db.expenses.orderBy('date').reverse().toArray(),
    db.closings.toArray(),
    db.scenarios.toArray(),
    db.recurringExpenses.toArray(),
    db.budgetPlans.toArray(),
    db.netWorthItems.toArray(),
    db.goals.toArray(),
  ]);
  if (!profile || !settings) return null;
  return { profile, settings, fixedCosts, debts, expenses, closings, scenarios, recurringExpenses, budgetPlans, netWorthItems, goals };
}

/** Substitui tudo de forma atômica (restaurar backup, carregar exemplo). */
export async function replaceAll(data: AppData): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await db.profile.put(data.profile);
    await db.settings.put(data.settings);
    for (const k of COLLECTIONS) await (db[k] as EntityTable<{ id: string }, 'id'>).bulkPut(data[k] as never);
  });
}

export async function wipe(): Promise<void> {
  await db.transaction('rw', db.tables, async () => Promise.all(db.tables.map((t) => t.clear())));
}

/** Pede ao navegador para não apagar os dados sob pressão de espaço. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
