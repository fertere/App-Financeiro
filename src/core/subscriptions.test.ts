import { describe, expect, it } from 'vitest';
import { detectSubscriptions, hintToRecurring } from './subscriptions';
import type { Expense } from './types';

describe('assinaturas', () => {
  const e = (id: string, date: string, amount: number, note: string, category = 'Lazer'): Expense => ({ id, date, amount, category, note });
  it('acha o que se repete em 3 meses com valor parecido', () => {
    const list = [
      e('1', '2027-01-07', 39.9, 'NETFLIX.COM 111'),
      e('2', '2027-02-07', 39.9, 'Netflix.com 222'),
      e('3', '2027-03-08', 44.9, 'NETFLIX.COM 333'),
      e('4', '2027-01-10', 25, 'Uber', 'Transporte'),
      e('5', '2027-03-10', 25, 'Uber', 'Transporte'),
      e('6', '2026-08-01', 10, 'Velho'),
      e('7', '2026-09-01', 10, 'Velho'),
      e('8', '2026-10-01', 10, 'Velho'),
    ];
    const h = detectSubscriptions(list, [], '2027-03-20');
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ note: 'NETFLIX.COM 333', amount: 44.9, day: 7, months: ['2027-01', '2027-02', '2027-03'] });
    expect(detectSubscriptions(list, [], '2027-03-20', [h[0].key])).toEqual([]);
    const r = hintToRecurring(h[0], 'r1', '2027-03-20');
    expect(r).toMatchObject({ amount: 44.9, day: 7, startMonth: '2027-03', generatedThrough: '2027-03' });
    expect(detectSubscriptions(list, [r], '2027-03-20')).toEqual([]);
  });
});
