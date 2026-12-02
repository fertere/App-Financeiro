import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { DEFAULT_REMINDERS, planReminders } from './reminders';

describe('lembretes', () => {
  it('agenda fechar o mês, resumo e véspera das parcelas, só no futuro', () => {
    const d = sampleData();
    d.debts[0].paid[0] = true;
    const r = planReminders(d, '2027-01-20', '10:00', DEFAULT_REMINDERS, 2);
    expect(r.map((x) => [x.at, x.title])).toEqual([
      ['2027-02-01T09:00', 'Fechar Jan/27'],
      ['2027-02-01T09:05', 'Resumo de Jan/27'],
      ['2027-02-09T09:00', 'Dívida parcelada: parcela vence amanhã'],
      ['2027-03-01T09:00', 'Fechar Fev/27'],
      ['2027-03-01T09:05', 'Resumo de Fev/27'],
      ['2027-03-09T09:00', 'Dívida parcelada: parcela vence amanhã'],
    ]);
    expect(new Set(r.map((x) => x.id)).size).toBe(r.length);
    expect(r[0].route).toBe('#/mes/2027-01');
  });
  it('respeita mês fechado, preferências e vencimento no próprio dia', () => {
    const d = sampleData();
    d.closings = [{ month: '2027-01', incomeRealized: 0, fixedRealized: {}, savedBalance: 0, note: '', closedAt: 'x' }];
    const r = planReminders(d, '2027-01-09', '12:00', { ...DEFAULT_REMINDERS, summary: false }, 1);
    expect(r.map((x) => x.title)).toEqual(['Dívida parcelada: parcela vence hoje', 'Dívida parcelada: parcela vence amanhã']);
    expect(planReminders(d, '2027-01-09', '12:00', { closeMonth: false, installments: false, summary: false, hour: 9 })).toEqual([]);
  });
});
