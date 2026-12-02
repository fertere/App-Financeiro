import { describe, expect, it } from 'vitest';
import { parseEntryText, parseSharedText } from './textEntry';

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

describe('texto compartilhado de outro app', () => {
  const cats = ['Transporte', 'Alimentação', 'Outros'];
  const rules = [{ keyword: 'uber', category: 'Transporte' }, { keyword: 'padaria', category: 'Alimentação' }];
  it('notificação de compra no cartão', () => {
    const p = parseSharedText('Compra aprovada no cartão final 1234: R$ 25,90 em UBER *TRIP em 02/12 às 14:32', '2026-12-05', cats, rules);
    expect(p).toMatchObject({ amount: 25.9, date: '2026-12-02', category: 'Transporte' });
    expect(p.note.toLowerCase()).toContain('uber');
  });
  it('valor com milhar e sem data', () => {
    const p = parseSharedText('Pix enviado: R$ 1.250,00 para Fulano', '2026-12-05', cats, rules);
    expect(p).toMatchObject({ amount: 1250, date: '2026-12-05' });
  });
  it('compra em padaria', () => {
    const p = parseSharedText('Você comprou R$ 12,50 na PADARIA SAO JOSE', '2026-12-05', cats, rules);
    expect(p).toMatchObject({ amount: 12.5, category: 'Alimentação' });
    expect(p.note).toMatch(/padaria/i);
  });
});
