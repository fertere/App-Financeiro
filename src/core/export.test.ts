import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import type { Expense } from './types';

const exp = (id: string, date: string, amount: number, category: string, extra: Partial<Expense> = {}): Expense => ({ id, date, amount, category, ...extra });

describe('exportação v1.4', () => {
  it('inclui recorrentes, orçamento, divididos e entradas por fonte', async () => {
    const { buildStateMarkdown } = await import('./export');
    const d = sampleData();
    d.settings.variableBudgets = { Transporte: 100 };
    d.recurringExpenses = [{ id: 'r', amount: 99.9, category: 'Saúde e academia', note: 'Academia', day: 5, startMonth: '2027-01', generatedThrough: null }];
    d.expenses = [exp('a', '2027-02-02', 80, 'Transporte', { shared: { paidBy: 'me', myPct: 50 } })];
    d.closings = [{ month: '2027-02', incomeRealized: 0, incomeBySource: { salary: 2888, 'rec-youtube': 500, extra: 50 }, fixedRealized: {}, savedBalance: 1000, note: '', closedAt: 'x' }];
    const md = buildStateMarkdown(d, '2027-02-10').replace(/\s/g, ' ');
    expect(md).toContain('## Gastos recorrentes');
    expect(md).toContain('Academia (Saúde e academia): R$ 99,90 todo dia 5.');
    expect(md).toContain('Transporte: R$ 40,00 de R$ 100,00 (40%).');
    expect(md).toContain('Namorada deve R$ 40,00 ao usuário');
    expect(md).toMatch(/Fev\/27: Salário CLT R\$ 2\.888,00; YouTube R\$ 500,00; Outras entradas R\$ 50,00\./);
  });
});
