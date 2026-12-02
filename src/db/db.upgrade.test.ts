import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';

describe('upgrade do banco local v1 → v4', () => {
  it('migra os dados gravados pela versão anterior do app', async () => {
    // Banco como a v1.3 deixava (versão 1 do Dexie).
    const old = new Dexie('app-financeiro');
    old.version(1).stores({ profile: 'id', settings: 'id', fixedCosts: 'id', debts: 'id', expenses: 'id, date, category', closings: 'month', scenarios: 'id' });
    await old.table('settings').put({ id: 'main', categories: ['A'] });
    await old.table('profile').put({ id: 'main', name: 'x' });
    await old.table('fixedCosts').put({ id: 'f', name: 'Aluguel', amount: 1000, split: { kind: 'mine' } });
    await old.table('expenses').put({ id: 'e', date: '2027-01-02', amount: 10, category: 'A' });
    old.close();

    const { db, loadAll } = await import('./db');
    const data = await loadAll();
    expect(db.verno).toBe(4);
    expect(data?.goals).toEqual([]);
    expect(data?.budgetPlans).toEqual([]);
    expect(data?.netWorthItems).toEqual([]);
    expect(data?.expenses[0]).toMatchObject({ tags: [], shared: null, createdAt: '2027-01-02T12:00:00.000Z' });
    expect(data?.fixedCosts[0].dueDay).toBeNull();
    expect(data?.settings.partnerName).toBe('');
    expect(data?.recurringExpenses).toEqual([]);
  });
});
