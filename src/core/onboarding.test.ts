import { describe, expect, it } from 'vitest';
import { onboardingData } from './onboarding';
import { projectMonth } from './projection';

const base = { fixed: [{ name: 'Aluguel', amount: 1000 }, { name: '', amount: 50 }], saved: 2000, month: '2027-03' };

describe('primeira configuração por perfil', () => {
  it('CLT sem data de início: mês atual já vem com salário cheio', () => {
    const d = onboardingData({ ...base, incomeType: 'clt', income: 3000 });
    expect(d.profile.clt.enabled).toBe(true);
    expect(d.profile.clt.startDate).toBe('2027-01-01');
    expect(d.fixedCosts).toHaveLength(1); // linha sem nome é ignorada
    expect(d.settings.initialSavedBalance).toBe(2000);
    const p = projectMonth(d, d.scenarios[0], '2027-03').totals;
    expect(p.fixed).toBe(1000);
    expect(p.income).toBeGreaterThan(2000);
  });

  it('MEI/autônomo vira renda recorrente líquida, sem CLT', () => {
    const d = onboardingData({ ...base, incomeType: 'autonomo', income: 4200 });
    expect(d.profile.clt.enabled).toBe(false);
    expect(d.profile.recurring).toMatchObject([{ kind: 'autonomo', amount: 4200 }]);
    expect(projectMonth(d, d.scenarios[0], '2027-03').totals.income).toBe(4200);
  });

  it('sem renda fixa: só custos e saldo', () => {
    const d = onboardingData({ ...base, incomeType: 'sem', income: 999 });
    expect(d.profile.clt.enabled).toBe(false);
    expect(d.profile.recurring).toEqual([]);
  });
});
