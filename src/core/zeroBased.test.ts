import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { categoryBudgets } from './budget';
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
