import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { evaluateAlerts } from './alerts';
import { categoryBreakdown, recentExpenses, savingsSeries, upcomingInstallments, variableProgress } from './insights';
import type { Expense } from './types';

const exp = (id: string, date: string, amount: number, category: string): Expense => ({ id, date, amount, category });

describe('parcelas a vencer', () => {
  it('lista a do mês e as vencidas, não as futuras', () => {
    const d = sampleData();
    expect(upcomingInstallments(d, '2026-12-15')).toEqual([]);
    const jan = upcomingInstallments(d, '2027-01-05');
    expect(jan).toHaveLength(1);
    expect(jan[0]).toMatchObject({ index: 0, due: '2027-01-10', overdue: false, amount: 450 });
    const mar = upcomingInstallments(d, '2027-03-20');
    expect(mar.map((x) => [x.index, x.overdue])).toEqual([[0, true], [1, true], [2, true]]);
    d.debts[0].paid[0] = true;
    expect(upcomingInstallments(d, '2027-03-20').map((x) => x.index)).toEqual([1, 2]);
  });
});

describe('progresso dos variáveis', () => {
  it('soma o lançado no mês contra o orçado', () => {
    const d = sampleData();
    d.settings.variableBudgets = { Transporte: 200, Lazer: 100 };
    d.expenses = [exp('a', '2027-02-03', 60, 'Transporte'), exp('b', '2027-02-10', 90, 'Lazer'), exp('c', '2027-03-01', 999, 'Lazer')];
    expect(variableProgress(d, '2027-02')).toEqual({ spent: 150, budget: 300, ratio: 0.5 });
    d.settings.variableBudgets = {};
    expect(variableProgress(d, '2027-02').ratio).toBe(0);
  });
});

describe('gastos por categoria', () => {
  it('ordena do maior ao menor e agrupa o excedente em "Outras"', () => {
    const d = sampleData();
    d.expenses = [
      exp('1', '2027-02-01', 100, 'A'),
      exp('2', '2027-02-01', 50, 'B'),
      exp('3', '2027-02-01', 30, 'C'),
      exp('4', '2027-02-01', 15, 'D'),
      exp('5', '2027-02-01', 5, 'E'),
    ];
    expect(categoryBreakdown(d, '2027-02', 5).map((s) => s.category)).toEqual(['A', 'B', 'C', 'D', 'E']);
    const s = categoryBreakdown(d, '2027-02', 3);
    expect(s.map((x) => [x.category, x.value])).toEqual([['A', 100], ['B', 50], ['Outras', 50]]);
    expect(s[2].other).toBe(true);
    expect(s.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1);
    expect(categoryBreakdown(d, '2027-03')).toEqual([]);
  });
});

describe('série do saldo guardado', () => {
  it('sem fechamento: parte do saldo inicial e projeta os próximos meses', () => {
    const d = sampleData();
    d.settings.initialSavedBalance = 1000;
    d.settings.referenceYieldMonthly = 0;
    const s = savingsSeries(d, '2027-02-10', 6, 3);
    expect(s.map((p) => [p.month, p.projected])).toEqual([['2027-01', false], ['2027-02', true], ['2027-03', true], ['2027-04', true]]);
    expect(s[0].value).toBe(1000);
    expect(s[1].value).toBeCloseTo(1000 + 1408, 0);
  });
  it('com fechamentos: usa os informados e projeta depois do último', () => {
    const d = sampleData();
    const c = { incomeRealized: 0, fixedRealized: {}, note: '', closedAt: '' };
    d.closings = [{ ...c, month: '2027-02', savedBalance: 3000 }, { ...c, month: '2027-03', savedBalance: 4000 }];
    const s = savingsSeries(d, '2027-04-02', 6, 2);
    expect(s.map((p) => [p.month, p.value > 0, p.projected])).toEqual([
      ['2027-02', true, false],
      ['2027-03', true, false],
      ['2027-04', true, true],
      ['2027-05', true, true],
    ]);
    expect(s[1].value).toBe(4000);
  });
});

describe('lançamentos recentes', () => {
  it('mais novos primeiro', () => {
    const d = sampleData();
    d.expenses = [exp('a', '2027-02-01', 1, 'X'), exp('b', '2027-02-05', 1, 'X'), exp('c', '2027-02-05', 1, 'X'), exp('d', '2027-01-30', 1, 'X')];
    expect(recentExpenses(d, 3).map((e) => e.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('alvo dos alertas', () => {
  it('parcela vencida aponta a dívida e o índice', () => {
    const a = evaluateAlerts(sampleData(), '2027-01-20').find((x) => x.ruleId === 'debt-overdue');
    expect(a?.target).toEqual({ kind: 'debtInstallment', debtId: 'divida', index: 0 });
  });
  it('compra grande aponta o lançamento', () => {
    const d = sampleData();
    d.expenses = [exp('tv', '2027-02-03', 900, 'Compras')];
    const a = evaluateAlerts(d, '2027-02-04').find((x) => x.ruleId === 'big-purchase');
    expect(a?.target).toEqual({ kind: 'expense', expenseId: 'tv', month: '2027-02' });
  });
});
