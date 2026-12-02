import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { monthSummary, summaryNotification } from './summary';
import type { Expense } from './types';

const exp = (id: string, date: string, amount: number, category: string): Expense => ({ id, date, amount, category });

describe('resumo do mês', () => {
  it('destaca categorias bem acima/abaixo da média dos 3 meses anteriores', () => {
    const d = sampleData();
    d.expenses = [
      ...['2027-01', '2027-02', '2027-03'].flatMap((m, i) => [exp(`t${i}`, `${m}-05`, 200, 'Transporte'), exp(`l${i}`, `${m}-06`, 300, 'Lazer'), exp(`a${i}`, `${m}-07`, 100, 'Alimentação')]),
      exp('t4', '2027-04-05', 260, 'Transporte'), // +30%, +60
      exp('l4', '2027-04-06', 150, 'Lazer'), // −50%, −150
      exp('a4', '2027-04-07', 120, 'Alimentação'), // +20%: não destaca
      exp('c4', '2027-04-08', 80, 'Compras'), // categoria nova
    ];
    const s = monthSummary(d, '2027-04');
    const kinds = s.highlights.map((h) => [h.kind, h.category]);
    expect(kinds).toContainEqual(['categoryUp', 'Transporte']);
    expect(kinds).toContainEqual(['categoryDown', 'Lazer']);
    expect(kinds).toContainEqual(['newCategory', 'Compras']);
    expect(kinds).not.toContainEqual(['categoryUp', 'Alimentação']);
    expect(s.highlights.find((h) => h.category === 'Transporte')!.text.replace(/\s/g, ' ')).toBe('Gastou 30% a mais em Transporte (R$ 260,00 × média de R$ 200,00).');
    expect(s.variable).toBe(610);
    expect(s.closed).toBe(false);
  });
  it('sem histórico não compara; fechado compara sobra com o previsto', () => {
    const d = sampleData();
    d.expenses = [exp('x', '2027-02-03', 100, 'Lazer')];
    d.closings = [{ month: '2027-02', incomeRealized: 3000, fixedRealized: {}, savedBalance: 0, note: '', closedAt: 'x' }];
    const s = monthSummary(d, '2027-02');
    expect(s.highlights[0].kind).toBe('surplusVsPlan');
    expect(s.highlights.some((h) => h.kind === 'categoryUp' || h.kind === 'newCategory')).toBe(false);
    const n = summaryNotification(s);
    expect(n.title).toBe('Resumo de Fev/27');
    expect(n.body.length).toBeGreaterThan(10);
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
