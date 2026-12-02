import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { variableSpendByCategory } from './projection';
import { myShare, owedByPartner, settleAll, settlement } from './shared';
import type { Expense } from './types';

const exp = (id: string, date: string, amount: number, category: string, extra: Partial<Expense> = {}): Expense => ({ id, date, amount, category, ...extra });

describe('gasto compartilhado e acerto', () => {
  it('conta só a minha parte na sobra e calcula quem deve a quem', () => {
    const d = sampleData();
    d.expenses = [
      exp('a', '2027-02-03', 100, 'Alimentação', { shared: { paidBy: 'me', myPct: 50 } }),
      exp('b', '2027-02-04', 60, 'Alimentação', { shared: { paidBy: 'partner', myPct: 50 } }),
      exp('c', '2027-02-05', 40, 'Alimentação'),
    ];
    expect(myShare(d.expenses[0])).toBe(50);
    expect(owedByPartner(d.expenses[0])).toBe(50);
    expect(owedByPartner(d.expenses[1])).toBe(-30);
    expect(variableSpendByCategory(d, '2027-02')).toEqual({ Alimentação: 120 });
    const s = settlement(d.expenses);
    expect(s).toMatchObject({ partnerOwes: 50, iOwe: 30, net: 20 });
    expect(s.open.map((e) => e.id)).toEqual(['b', 'a']);
    const settled = settleAll(d.expenses);
    expect(settled).toHaveLength(2);
    expect(settlement(settled).net).toBe(0);
    // Acertado continua contando a minha parte na sobra.
    expect(myShare(settled[0])).toBe(50);
  });
});
