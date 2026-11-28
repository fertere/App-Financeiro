import Dexie, { type EntityTable } from 'dexie';
import type { AppData, Closing, Debt, Expense, FixedCost, Profile, Scenario, Settings } from '../core/types';
import { SCHEMA_VERSION } from '../core/schema';

/**
 * Banco local (IndexedDB) via Dexie. Cada coleção é uma tabela; perfil e configurações são
 * documentos únicos (id 'main').
 * Mudou o formato? Crie `this.version(N+1).stores(...).upgrade(tx => ...)` aqui, reaproveitando
 * a mesma migração de core/schema.ts, e incremente SCHEMA_VERSION.
 */
class FinanceDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  fixedCosts!: EntityTable<FixedCost, 'id'>;
  debts!: EntityTable<Debt, 'id'>;
  expenses!: EntityTable<Expense, 'id'>;
  closings!: EntityTable<Closing, 'month'>;
  scenarios!: EntityTable<Scenario, 'id'>;

  constructor() {
    super('app-financeiro');
    this.version(SCHEMA_VERSION).stores({
      profile: 'id',
      settings: 'id',
      fixedCosts: 'id',
      debts: 'id',
      expenses: 'id, date, category',
      closings: 'month',
      scenarios: 'id',
    });
  }
}

export const db = new FinanceDB();

const COLLECTIONS = ['fixedCosts', 'debts', 'expenses', 'closings', 'scenarios'] as const;

export async function loadAll(): Promise<AppData | null> {
  const [profile, settings, fixedCosts, debts, expenses, closings, scenarios] = await Promise.all([
    db.profile.get('main'),
    db.settings.get('main'),
    db.fixedCosts.toArray(),
    db.debts.toArray(),
    db.expenses.orderBy('date').reverse().toArray(),
    db.closings.toArray(),
    db.scenarios.toArray(),
  ]);
  if (!profile || !settings) return null;
  return { profile, settings, fixedCosts, debts, expenses, closings, scenarios };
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
