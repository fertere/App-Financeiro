import { describe, expect, it } from 'vitest';
import { recategorize } from './search';
import type { Expense } from './types';

const ex = (id: string, category: string): Expense => ({ id, date: '2027-02-01', amount: 10, category });

describe('edição em lote', () => {
  it('troca a categoria só dos escolhidos e devolve só os que mudaram', () => {
    const list = [ex('a', 'Uber'), ex('b', 'Mercado'), ex('c', 'Mercado')];
    const out = recategorize(list, new Set(['a', 'b']), 'Mercado');
    expect(out).toEqual([{ ...list[0], category: 'Mercado' }]);
    expect(list[0].category).toBe('Uber'); // não muta a entrada
  });
});
