import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { monthAgenda, monthGrid, undatedFixed } from './calendar';

describe('calendário', () => {
  it('lista fixos com dia, parcelas e recorrentes do mês', () => {
    const d = sampleData();
    d.recurringExpenses = [{ id: 'r', amount: 50, category: 'Lazer', note: 'Streaming', day: 15, startMonth: '2027-01', generatedThrough: '2027-02' }];
    d.debts[0].paid[1] = true;
    const ag = monthAgenda(d, '2027-02', '2027-02-12');
    expect(ag.map((a) => [a.date, a.kind, a.name, a.amount, a.done])).toEqual([
      ['2027-02-10', 'fixed', 'Aluguel', 1000, false],
      ['2027-02-10', 'installment', 'Dívida parcelada 2/7', 450, true],
      ['2027-02-15', 'recurring', 'Streaming', 50, true],
      ['2027-02-20', 'fixed', 'Energia', 300, false],
    ]);
    expect(undatedFixed(d, '2027-02').map((c) => c.id)).toEqual(['agua-beber', 'agua-banho', 'gas']);
    d.debts[0].paid[1] = false;
    expect(monthAgenda(d, '2027-02', '2027-02-12').find((a) => a.kind === 'installment')?.overdue).toBe(true);
  });
  it('monta a grade começando no domingo', () => {
    const g = monthGrid('2027-02'); // 1º/02/2027 é segunda
    expect(g[0]).toEqual([null, '2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05', '2027-02-06']);
    expect(g.flat().filter(Boolean)).toHaveLength(28);
    expect(g.every((w) => w.length === 7)).toBe(true);
  });
});
