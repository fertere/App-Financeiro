import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { db, loadAll, replaceAll, wipe } from './db';

describe('banco local', () => {
  it('grava e lê tudo', async () => {
    expect(await loadAll()).toBeNull();
    const d = sampleData();
    d.expenses = [{ id: 'e1', date: '2027-01-02', amount: 30, category: 'Transporte' }];
    await replaceAll(d);
    const back = await loadAll();
    expect(back?.profile.clt.grossSalary).toBe(3466.7);
    expect(back?.fixedCosts).toHaveLength(5);
    expect(back?.expenses[0].amount).toBe(30);
    await wipe();
    expect(await db.profile.count()).toBe(0);
  });
});
