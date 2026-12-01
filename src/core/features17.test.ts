import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { categoryBudgets } from './budget';
import { debtBalanceAt, netWorthAt, netWorthChange, netWorthSeries, valueAt } from './netWorth';
import { projectMonth } from './projection';
import { assignRestToSaving, startPlan, zeroBased } from './zeroBased';

describe('orçamento base zero', () => {
  it('distribui a renda até sobrar zero e o plano do mês vale no lugar do padrão', () => {
    const d = sampleData();
    d.settings.variableBudgets = { Transporte: 200, Lazer: 100 };
    const v = zeroBased(d, '2027-02');
    const p = projectMonth(d, d.scenarios[0], '2027-02').totals;
    expect(v.hasPlan).toBe(false);
    expect(v.variable).toBe(300);
    expect(v.unassigned).toBe(Math.round((p.income - p.fixed - p.debts - 300) * 100) / 100);

    const plan = startPlan(d, '2027-02');
    expect(plan.budgets).toEqual({ Transporte: 200, Lazer: 100 });
    d.budgetPlans = [plan];
    expect(zeroBased(d, '2027-02')).toMatchObject({ hasPlan: true, unassigned: 0 });

    d.budgetPlans = [{ ...plan, budgets: { Transporte: 300, Lazer: 100 } }];
    const v2 = zeroBased(d, '2027-02');
    expect(v2.unassigned).toBe(-100);
    expect(projectMonth(d, d.scenarios[0], '2027-02').totals.variable).toBe(400);
    expect(categoryBudgets(d, '2027-02').find((b) => b.category === 'Transporte')?.budget).toBe(300);
    // Outros meses continuam no padrão.
    expect(projectMonth(d, d.scenarios[0], '2027-03').totals.variable).toBe(300);
    const fixed = assignRestToSaving(d.budgetPlans[0], v2);
    expect(fixed.saving).toBeCloseTo(plan.saving - 100, 2);
  });
});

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

describe('comparação por categoria', () => {
  it('compara o mês com a média dos 3 anteriores', async () => {
    const { categoryComparison } = await import('./summary');
    const d = sampleData();
    d.expenses = [
      { id: '1', date: '2027-01-02', amount: 90, category: 'A' },
      { id: '2', date: '2027-04-02', amount: 100, category: 'A' },
      { id: '3', date: '2027-04-03', amount: 10, category: 'B' },
    ];
    expect(categoryComparison(d, '2027-04')).toEqual([
      { category: 'A', now: 100, avg: 30, delta: 70 },
      { category: 'B', now: 10, avg: 0, delta: 10 },
    ]);
  });
});
