import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { contribute, goalStatus, goalsPlan } from './goals';
import type { Goal } from './types';

const goal = (p: Partial<Goal> = {}): Goal => ({ id: 'g', name: 'Reserva', target: 6000, targetMonth: '2027-12', contributions: {}, createdAt: '', ...p });

describe('metas', () => {
  it('calcula quanto falta e quanto guardar por mês até o prazo', () => {
    const s = goalStatus(goal({ contributions: { '2027-01': 500, '2027-02': 500 } }), '2027-03');
    expect(s).toMatchObject({ saved: 1000, left: 5000, monthsLeft: 10, perMonth: 500, late: false, done: false });
    expect(s.ratio).toBeCloseTo(1 / 6);
  });

  it('meta atingida não pede mais nada; prazo vencido marca atraso', () => {
    expect(goalStatus(goal({ target: 100, contributions: { '2027-01': 120 } }), '2027-03')).toMatchObject({ done: true, left: 0, perMonth: null });
    expect(goalStatus(goal({ targetMonth: '2027-02' }), '2027-03')).toMatchObject({ late: true, monthsLeft: 0, perMonth: 6000 });
  });

  it('sem prazo: estima os meses pelo ritmo dos últimos 3 meses', () => {
    const s = goalStatus(goal({ targetMonth: null, contributions: { '2027-01': 300, '2027-02': 300, '2026-12': 300 } }), '2027-03');
    expect(s).toMatchObject({ perMonth: null, monthsLeft: null, etaMonths: 17 }); // faltam 5.100 a 300/mês
  });

  it('registrar 0 apaga o registro do mês', () => {
    const g = contribute(contribute(goal(), '2027-03', 200), '2027-03', 0);
    expect(g.contributions).toEqual({});
  });

  it('compara o que as metas pedem com o "Guardar" do plano do mês', () => {
    const d = sampleData();
    d.goals = [goal({ targetMonth: '2027-06' })]; // 6.000 em 4 meses (mar–jun) = 1.500/mês
    d.budgetPlans = [{ month: '2027-03', budgets: {}, saving: 1000 }];
    const p = goalsPlan(d, '2027-03');
    expect(p).toMatchObject({ needed: 1500, saving: 1000, gap: -500 });
  });
});
