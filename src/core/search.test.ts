import { describe, expect, it } from 'vitest';
import { expensesToCsv, recategorize, allTags, filterExpenses, isEmptyFilter, parseTags } from './search';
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

const exp = (id: string, date: string, amount: number, category: string, extra: Partial<Expense> = {}): Expense => ({ id, date, amount, category, ...extra });

describe('busca e filtro', () => {
  const list = [
    exp('1', '2027-02-01', 25, 'Transporte', { note: 'Uber pro trabalho', createdAt: 'a' }),
    exp('2', '2027-02-01', 40, 'Cuidados pessoais', { note: 'Barbeiro', tags: ['rotina'], createdAt: 'b' }),
    exp('3', '2027-03-02', 600, 'Compras', { note: 'Fone', tags: ['rotina', 'presente'], shared: { paidBy: 'me', myPct: 50 } }),
  ];
  it('procura na nota, categoria e tags sem acento', () => {
    expect(filterExpenses(list, { text: 'uber' }).map((e) => e.id)).toEqual(['1']);
    expect(filterExpenses(list, { text: 'CUIDADOS' }).map((e) => e.id)).toEqual(['2']);
    expect(filterExpenses(list, { text: 'presente' }).map((e) => e.id)).toEqual(['3']);
    expect(filterExpenses(list, { text: 'trabálho uber' }).map((e) => e.id)).toEqual(['1']);
  });
  it('filtra por categoria, tag, faixa de valor, período e compartilhado', () => {
    expect(filterExpenses(list, { categories: ['Transporte', 'Compras'] }).map((e) => e.id)).toEqual(['3', '1']);
    expect(filterExpenses(list, { tags: ['rotina'] }).map((e) => e.id)).toEqual(['3', '2']);
    expect(filterExpenses(list, { min: 30, max: 100 }).map((e) => e.id)).toEqual(['2']);
    expect(filterExpenses(list, { from: '2027-03-01' }).map((e) => e.id)).toEqual(['3']);
    expect(filterExpenses(list, { sharedOnly: true }).map((e) => e.id)).toEqual(['3']);
    expect(isEmptyFilter({ text: ' ' })).toBe(true);
    expect(isEmptyFilter({ min: 0 })).toBe(false);
  });
  it('lista e interpreta tags', () => {
    expect(allTags(list)).toEqual(['rotina', 'presente']);
    expect(parseTags('#Viagem casa, viagem')).toEqual(['viagem', 'casa']);
  });
});

describe('exportar CSV', () => {
  it('gera ; com vírgula decimal, datas dd/mm/aaaa e escapa aspas', () => {
    const list: Expense[] = [
      { id: '2', date: '2027-02-10', amount: 50, category: 'Lazer', note: 'Cinema "3D"', tags: ['casal'], shared: { paidBy: 'me', myPct: 50 } },
      { id: '1', date: '2027-02-01', amount: 12.5, category: 'Transporte' },
    ];
    const csv = expensesToCsv(list, (e) => (e.shared ? e.amount / 2 : e.amount));
    expect(csv.split('\n')).toEqual([
      'Data;Valor;Sua parte;Categoria;Nota;Tags;Dividido',
      '01/02/2027;12,50;12,50;Transporte;;;não',
      '10/02/2027;50,00;25,00;Lazer;"Cinema ""3D""";#casal;sim',
      '',
    ]);
  });
});
