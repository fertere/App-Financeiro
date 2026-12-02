import { describe, expect, it } from 'vitest';
import { parseEntryText } from './textEntry';

describe('lançar por texto', () => {
  const cats = ['Transporte', 'Alimentação', 'Cuidados pessoais', 'Lazer', 'Outros'];
  const p = (t: string) => parseEntryText(t, '2027-02-18', cats, []);
  it('entende valor, data, categoria e tags', () => {
    expect(p('uber 25 ontem')).toEqual({ amount: 25, note: 'Uber', category: 'Transporte', date: '2027-02-17', tags: [] });
    expect(p('mercado 132,90 #casa')).toMatchObject({ amount: 132.9, note: 'Mercado', category: 'Alimentação', tags: ['casa'] });
    expect(p('barbeiro r$ 40 12/02')).toMatchObject({ amount: 40, category: 'Cuidados pessoais', date: '2027-02-12' });
    expect(p('show 1.250,00 lazer')).toMatchObject({ amount: 1250, category: 'Lazer', note: 'Show lazer' });
    expect(p('presente 80 28/12').date).toBe('2026-12-28');
    expect(p('algo sem valor')).toMatchObject({ amount: null, category: null });
  });
});
