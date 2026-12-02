import { describe, expect, it } from 'vitest';
import { dueRecurring, recurringDate } from './recurring';
import type { RecurringExpense } from './types';

describe('gastos recorrentes', () => {
  const r: RecurringExpense = { id: 'acad', amount: 99.9, category: 'Saúde e academia', note: 'Academia', day: 31, startMonth: '2027-01', generatedThrough: null };
  let n = 0;
  const id = () => `g${++n}`;

  it('limita o dia ao fim do mês', () => {
    expect(recurringDate(r, '2027-02')).toBe('2027-02-28');
    expect(recurringDate({ day: 5 }, '2027-02')).toBe('2027-02-05');
  });
  it('gera os meses devidos até hoje, uma vez só', () => {
    const run = dueRecurring([r], '2027-03-30', id, 'T');
    expect(run.expenses.map((e) => e.date)).toEqual(['2027-01-31', '2027-02-28']);
    expect(run.expenses[0]).toMatchObject({ amount: 99.9, recurringId: 'acad', note: 'Academia', createdAt: 'T' });
    expect(run.updated[0].generatedThrough).toBe('2027-02');
    const again = dueRecurring(run.updated, '2027-03-30', id);
    expect(again.expenses).toEqual([]);
    expect(again.updated).toEqual([]);
    expect(dueRecurring(run.updated, '2027-03-31', id).expenses.map((e) => e.date)).toEqual(['2027-03-31']);
  });
  it('respeita o mês final', () => {
    const run = dueRecurring([{ ...r, day: 1, endMonth: '2027-02' }], '2027-06-10', id);
    expect(run.expenses).toHaveLength(2);
  });
});
