// Dados de exemplo carregáveis na 1ª abertura. São DADOS de perfil, não regras do app.
import { defaultSettings, emptyProfile } from '../core/defaults';
import type { AppData, FixedCost, Scenario } from '../core/types';

export function sampleData(): AppData {
  const scenarios: Scenario[] = [
    { id: 'sozinho', name: 'Sozinho', applySplits: false, include13th: true, includePlr: true, includeOtherEventual: true },
    { id: 'dividido', name: 'Dividido 50/50', applySplits: true, include13th: true, includePlr: true, includeOtherEventual: true },
    { id: 'sozinho-sem-extras', name: 'Sozinho, sem 13º e PLR', applySplits: false, include13th: false, includePlr: false, includeOtherEventual: false },
  ];
  const half = { kind: 'half' as const, since: '2027-01' };
  const fixedCosts: FixedCost[] = [
    { id: 'aluguel', name: 'Aluguel', amount: 1000, dueDay: 10, split: half },
    { id: 'agua-beber', name: 'Água de beber', amount: 120, split: half },
    { id: 'agua-banho', name: 'Água do banho', amount: 60, split: half },
    { id: 'energia', name: 'Energia', amount: 200, dueDay: 20, rangeMin: 100, ceiling: 300, split: half },
    { id: 'gas', name: 'Gás', amount: 50, split: half },
  ];
  const profile = emptyProfile();
  profile.name = 'Exemplo';
  profile.clt = {
    enabled: true,
    employer: 'Empresa CLT',
    grossSalary: 3466.7,
    startDate: '2026-12-07',
    healthPlan: 220,
    mealVoucherMonthly: 900,
    mealVoucherDiscountPct: 0.06,
    otherDeductions: [],
    receives13th: true,
  };
  profile.recurring = [{ id: 'youtube', name: 'YouTube', kind: 'outro', amount: 500 }];
  profile.eventual = [
    { id: 'plr-2027', name: 'PLR 2027 (mínimo 1 salário)', kind: 'plr', amount: 3466.7, month: '2027-08', confirmed: false },
  ];
  profile.benefits = [{ id: 'vr', name: 'Vale-refeição (R$ 43/dia)', monthlyValue: 900 }];
  profile.toConfirm = ['Mês de pagamento da PLR 2027 (colocado em ago/27 só para projeção).'];
  return {
    profile,
    settings: { ...defaultSettings('sozinho'), partnerName: 'Namorada' },
    fixedCosts,
    debts: [
      { id: 'divida', name: 'Dívida parcelada', installment: 450, count: 7, startMonth: '2027-01', dueDay: 10, paid: Array(7).fill(false) },
    ],
    expenses: [],
    closings: [],
    scenarios,
    recurringExpenses: [],
    budgetPlans: [],
    netWorthItems: [],
    goals: [],
  };
}
