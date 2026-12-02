import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { calcInss, calcIrrf, payslip, plrNet, salaryPaidIn, thirteenth } from './payroll';
import { projectMonth, projectSavings, projectYear, closingIncome, realizeMonth } from './projection';
import { DEFAULT_TAX } from './defaults';

const data = sampleData();
const solo = data.scenarios.find((s) => s.id === 'sozinho')!;
const split = data.scenarios.find((s) => s.id === 'dividido')!;
const core = data.scenarios.find((s) => s.id === 'sozinho-sem-extras')!;

describe('INSS e IR (tabela 2026)', () => {
  it('INSS progressivo sobre R$ 3.466,70', () => {
    // 1621×7,5% + (2902,84−1621)×9% + (3466,70−2902,84)×12%
    expect(calcInss(3466.7, DEFAULT_TAX.inss)).toBe(304.6);
  });
  it('INSS respeita o teto', () => {
    expect(calcInss(20000, DEFAULT_TAX.inss)).toBe(calcInss(8475.55, DEFAULT_TAX.inss));
  });
  it('IR isento até R$ 5.000', () => {
    expect(calcIrrf(5000, calcInss(5000, DEFAULT_TAX.inss), DEFAULT_TAX)).toBe(0);
  });
  it('IR com redutor entre 5.000 e 7.350 é menor que a tabela cheia', () => {
    const inss = calcInss(6000, DEFAULT_TAX.inss);
    const ir = calcIrrf(6000, inss, DEFAULT_TAX);
    expect(ir).toBeGreaterThan(0);
    expect(ir).toBeLessThan(calcIrrf(7400, calcInss(7400, DEFAULT_TAX.inss), DEFAULT_TAX));
  });
  it('PLR de 1 salário é isenta e sem INSS', () => {
    expect(plrNet(3466.7, DEFAULT_TAX).net).toBe(3466.7);
  });
});

describe('Valores de referência (sozinho)', () => {
  it('líquido cheio ~R$ 2.888', () => {
    expect(payslip(data.profile.clt, DEFAULT_TAX, '2027-01').net).toBeCloseTo(2888.1, 1);
  });
  it('Jan/27 recebe o proporcional de dezembro ~R$ 2.387', () => {
    const s = salaryPaidIn(data.profile.clt, DEFAULT_TAX, '2027-01')!;
    expect(s.workMonth).toBe('2026-12');
    expect(Math.abs(s.net - 2387)).toBeLessThan(5);
  });
  it('nada de salário antes do primeiro pagamento', () => {
    expect(salaryPaidIn(data.profile.clt, DEFAULT_TAX, '2026-12')).toBeNull();
  });
  it('sobra Fev–Jul R$ 1.408/mês e Ago–Dez R$ 1.858/mês (núcleo)', () => {
    for (const m of ['2027-02', '2027-03', '2027-04', '2027-05', '2027-06', '2027-07'])
      expect(Math.round(projectMonth(data, core, m).totals.surplus)).toBe(1408);
    for (const m of ['2027-08', '2027-09', '2027-10', '2027-11', '2027-12'])
      expect(Math.round(projectMonth(data, core, m).totals.surplus)).toBe(1858);
  });
  it('13º integral em 2027: 1ª parcela em nov sem desconto, 2ª em dez com INSS sobre o total', () => {
    const t = thirteenth(data.profile.clt, DEFAULT_TAX, 2027)!;
    expect(t.avos).toBe(12);
    expect(t.first).toEqual({ month: '2027-11', amount: 1733.35 });
    expect(t.second.inss).toBe(304.6);
    expect(t.second.amount).toBe(1428.75);
  });
  it('ano com 13º + PLR: entra ~46.784, sai 21.510, sobra ~25.274', () => {
    const y = projectYear(data, solo, 2027);
    expect(Math.abs(y.totals.income - 46784)).toBeLessThan(5);
    expect(y.totals.out).toBe(21510);
    expect(Math.abs(y.totals.surplus - 25274)).toBeLessThan(5);
  });
  it('50/50: sai 12.330, sobra ~34.454', () => {
    const y = projectYear(data, split, 2027);
    expect(y.totals.out).toBe(12330);
    expect(Math.abs(y.totals.surplus - 34454)).toBeLessThan(5);
  });
});

describe('Divisão e saldo projetado', () => {
  it('divisão só vale a partir da data de início', () => {
    const p = projectMonth(data, split, '2026-12');
    expect(p.fixed.every((f) => f.share === 1)).toBe(true);
  });
  it('saldo projetado usa o fechamento quando existe', () => {
    const d = structuredClone(data);
    d.settings.referenceYieldMonthly = 0;
    d.closings = [{ month: '2027-01', incomeRealized: 0, fixedRealized: {}, savedBalance: 10000, note: '', closedAt: '' }];
    const s = projectSavings(d, core, ['2027-01', '2027-02']);
    expect(s['2027-01']).toBe(10000);
    expect(Math.round(s['2027-02'])).toBe(11408);
  });
});

describe('entradas por fonte', () => {
  it('o recebido é a soma das fontes quando informadas', () => {
    expect(closingIncome({ incomeRealized: 100, incomeBySource: { salary: 2000, 'rec-youtube': 450.5 } })).toBe(2450.5);
    expect(closingIncome({ incomeRealized: 100, incomeBySource: {} })).toBe(100);
    expect(closingIncome({ incomeRealized: 100 })).toBe(100);
    const d = sampleData();
    const r = realizeMonth(d, d.scenarios[0], '2027-02', { month: '2027-02', incomeRealized: 0, incomeBySource: { salary: 2900, x: 100 }, fixedRealized: {}, savedBalance: 0, note: '', closedAt: '' });
    expect(r.income).toBe(3000);
  });
});
