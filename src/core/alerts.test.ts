import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { evaluateAlerts, monthsOfSurplus } from './alerts';
import { buildStateMarkdown } from './export';
import type { AppData } from './types';

const ids = (d: AppData, today: string) => evaluateAlerts(d, today).map((a) => a.ruleId);

describe('alertas', () => {
  it('sobra negativa', () => {
    const d = sampleData();
    expect(ids(d, '2027-03-05')).not.toContain('negative-surplus');
    d.fixedCosts[0].amount = 5000;
    expect(ids(d, '2027-03-05')).toContain('negative-surplus');
  });
  it('parcela vencida e não paga', () => {
    const d = sampleData();
    expect(ids(d, '2027-01-10')).not.toContain('debt-overdue');
    expect(evaluateAlerts(d, '2027-02-15').filter((a) => a.ruleId === 'debt-overdue')).toHaveLength(2);
    d.debts[0].paid[0] = true;
    d.debts[0].paid[1] = true;
    expect(ids(d, '2027-02-15')).not.toContain('debt-overdue');
  });
  it('custo fixo acima do teto no último fechamento', () => {
    const d = sampleData();
    d.closings = [{ month: '2027-02', incomeRealized: 3388, fixedRealized: { energia: 340 }, savedBalance: 1000, note: '', closedAt: '' }];
    const a = evaluateAlerts(d, '2027-03-01').find((x) => x.ruleId === 'fixed-over-ceiling');
    expect(a?.message).toContain('Energia');
  });
  it('saldo guardado caindo', () => {
    const d = sampleData();
    const c = { incomeRealized: 0, fixedRealized: {}, note: '', closedAt: '' };
    d.closings = [{ ...c, month: '2027-02', savedBalance: 5000 }, { ...c, month: '2027-03', savedBalance: 4000 }];
    expect(ids(d, '2027-04-01')).toContain('savings-falling');
    d.closings[1].savedBalance = 6000;
    expect(ids(d, '2027-04-01')).not.toContain('savings-falling');
  });
  it('variável acima da média 3 meses por 2 meses seguidos', () => {
    const d = sampleData();
    const e = (date: string, amount: number) => ({ id: date, date, amount, category: 'Transporte' });
    d.expenses = [e('2027-01-05', 100), e('2027-02-05', 100), e('2027-03-05', 100), e('2027-04-05', 200), e('2027-05-05', 200)];
    expect(ids(d, '2027-05-20')).toContain('variable-above-average');
    expect(ids(d, '2027-04-20')).not.toContain('variable-above-average');
  });
  it('compra grande mostra meses de sobra equivalentes', () => {
    const d = sampleData();
    d.expenses = [{ id: 'x', date: '2027-03-02', amount: 1500, category: 'Compras', note: 'Celular' }];
    const a = evaluateAlerts(d, '2027-03-10').find((x) => x.ruleId === 'big-purchase');
    expect(a?.message).toMatch(/Celular .* equivale a 0,\d meses/);
    expect(monthsOfSurplus(d, 1500, '2027-03')).toBeGreaterThan(0);
  });
  it('alerta desativado não aparece', () => {
    const d = sampleData();
    d.settings.alerts['debt-overdue'].enabled = false;
    expect(ids(d, '2027-03-15')).not.toContain('debt-overdue');
  });
});

describe('exportação', () => {
  it('tem todas as seções do ESTADO ATUAL', () => {
    const md = buildStateMarkdown(sampleData(), '2027-01-15');
    for (const h of ['Saldo guardado', 'Renda', 'Descontos', 'Custos fixos', 'Dívida', 'Fechamentos', 'A confirmar', 'Decisões'])
      expect(md).toContain(`## ${h}`);
    expect(md).toContain('PLR 2027');
  });
});
