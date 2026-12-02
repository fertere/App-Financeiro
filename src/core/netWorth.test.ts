import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { debtBalanceAt, netWorthAt, netWorthChange, netWorthSeries, valueAt } from './netWorth';

describe('patrimônio líquido', () => {
  it('soma saldo guardado e itens, desconta dívidas a pagar', () => {
    const d = sampleData();
    d.settings.initialSavedBalance = 1000;
    d.closings = [{ month: '2027-02', incomeRealized: 0, fixedRealized: {}, savedBalance: 2500, note: '', closedAt: 'x' }];
    d.debts[0].paid = [true, true, false, false, false, false, false];
    d.netWorthItems = [
      { id: 'fgts', name: 'FGTS', kind: 'asset', values: { '2027-01': 300, '2027-03': 600 } },
      { id: 'emp', name: 'Empréstimo família', kind: 'liability', values: { '2027-02': 1000 } },
    ];
    expect(valueAt(d.netWorthItems[0], '2027-02')).toBe(300);
    expect(valueAt(d.netWorthItems[0], '2026-12')).toBeNull();
    expect(debtBalanceAt(d, '2027-02')).toBe(5 * 450);
    expect(debtBalanceAt(d, '2026-12')).toBe(7 * 450);
    const feb = netWorthAt(d, '2027-02');
    expect(feb.point).toEqual({ month: '2027-02', assets: 2800, liabilities: 3250, net: -450 });
    expect(feb.lines.map((l) => l.name)).toEqual(['Saldo guardado', 'Dívidas parceladas (a pagar)', 'FGTS', 'Empréstimo família']);
    const s = netWorthSeries(d, '2027-03', 3);
    expect(s.map((p) => p.month)).toEqual(['2027-01', '2027-02', '2027-03']);
    expect(s[0].net).toBe(1000 + 300 - 6 * 450); // jan: 1ª parcela paga, faltam 6
    expect(netWorthChange(d, '2027-03')).toBe(s[2].net - s[1].net);
  });
});
