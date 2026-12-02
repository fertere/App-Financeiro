import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { evaluateAlerts } from './alerts';
import { categoryBudgets } from './budget';
import type { Expense } from './types';

const exp = (id: string, date: string, amount: number, category: string, extra: Partial<Expense> = {}): Expense => ({ id, date, amount, category, ...extra });

describe('orçamento por categoria', () => {
  it('marca perto (≥ 80%) e estourado, e gera alerta', () => {
    const d = sampleData();
    d.settings.variableBudgets = { Transporte: 100, Lazer: 200, Compras: 300 };
    d.expenses = [exp('a', '2027-02-02', 85, 'Transporte'), exp('b', '2027-02-03', 250, 'Lazer'), exp('c', '2027-02-03', 10, 'Compras')];
    const b = categoryBudgets(d, '2027-02');
    expect(b.map((x) => [x.category, x.state])).toEqual([['Transporte', 'near'], ['Lazer', 'over'], ['Compras', 'ok']]);
    expect(b[1]).toMatchObject({ spent: 250, left: -50, ratio: 1.25 });
    const alerts = evaluateAlerts(d, '2027-02-10').filter((a) => a.ruleId === 'budget-near');
    expect(alerts.map((a) => a.message.replace(/\s/g, ' '))).toEqual([
      'Transporte: 85% do orçado em Fev/27 (R$ 85,00 de R$ 100,00).',
      'Lazer: 125% do orçado em Fev/27 (R$ 250,00 de R$ 200,00).',
    ]);
    d.settings.alerts['budget-near'] = { enabled: true, threshold: 0.9 };
    expect(evaluateAlerts(d, '2027-02-10').filter((a) => a.ruleId === 'budget-near')).toHaveLength(1);
  });
});
