import { describe, expect, it } from 'vitest';
import { emptyData } from './defaults';
import { hoursOfWork, indicatorSeries, monthIndicators, personalInflation, smallLeaks } from './metrics';
import type { AppData, Expense } from './types';

function base(): AppData {
  const d = emptyData();
  d.profile.recurring = [{ id: 'r', name: 'Renda', kind: 'autonomo', amount: 4000 }];
  d.fixedCosts = [{ id: 'f', name: 'Aluguel', amount: 1000, split: { kind: 'mine' } }];
  return d;
}
const exp = (id: string, date: string, amount: number, note?: string): Expense => ({ id, date, amount, category: 'Alimentação', note });

describe('indicadores do mês', () => {
  it('mês aberto usa o previsto: taxa de poupança e % da renda', () => {
    const d = base();
    d.settings.variableBudgets = { Alimentação: 600 }; // mês aberto: variáveis pelo orçado
    const i = monthIndicators(d, '2027-03');
    expect(i).toMatchObject({ realized: false, income: 4000, surplus: 2400, savingRate: 0.6, fixedPct: 0.25, variablePct: 0.15, debtPct: 0 });
  });

  it('mês fechado usa o realizado', () => {
    const d = base();
    d.closings = [{ month: '2027-03', incomeRealized: 5000, fixedRealized: { f: 1000 }, savedBalance: 0, note: '', closedAt: '' }];
    expect(monthIndicators(d, '2027-03')).toMatchObject({ realized: true, income: 5000, savingRate: 0.8 });
  });

  it('série de 12 meses termina no mês pedido; renda zero não divide', () => {
    const s = indicatorSeries(emptyData(), '2027-03');
    expect(s).toHaveLength(12);
    expect(s[11].month).toBe('2027-03');
    expect(s[0].month).toBe('2026-04');
    expect(s[11].savingRate).toBeNull();
  });
});

describe('inflação pessoal e vazamentos', () => {
  it('compara os mesmos fixos com 12 meses antes', () => {
    const d = base();
    const c = (month: string, v: number) => ({ month, incomeRealized: 0, fixedRealized: { f: v }, savedBalance: 0, note: '', closedAt: '' });
    d.closings = [c('2026-03', 1000), c('2027-03', 1100)];
    expect(personalInflation(d, '2027-03')).toEqual({ now: 1100, before: 1000, change: 0.1 });
    expect(personalInflation(d, '2027-02')).toBeNull();
  });

  it('agrupa gastos pequenos repetidos e dá a média mensal', () => {
    const d = base();
    d.expenses = [exp('1', '2027-01-03', 12, 'Café'), exp('2', '2027-02-03', 12, 'café'), exp('3', '2027-03-03', 15, 'Cafe'), exp('4', '2027-03-04', 80, 'Mercado'), exp('5', '2027-03-05', 9, 'Bala')];
    const l = smallLeaks(d, '2027-03');
    expect(l.items).toEqual([{ label: 'Café', monthly: 13, count: 3 }]);
    expect(l.total).toBe(13);
  });

  it('horas de trabalho', () => {
    expect(hoursOfWork(100, 3520)).toBe(5);
    expect(hoursOfWork(100, 0)).toBeNull();
  });
});
