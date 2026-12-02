// Primeira configuração guiada: transforma as respostas do assistente num AppData inicial.
// Função pura; a tela só coleta as respostas. Nada aqui assume um perfil específico.
import { emptyData, uid } from './defaults';
import { addMonths } from './months';
import type { AppData, FixedCost, RecurringKind } from './types';

export type IncomeType = 'clt' | 'pj' | 'mei' | 'autonomo' | 'sem';

export interface OnboardingAnswers {
  name?: string;
  incomeType: IncomeType;
  /** CLT: salário bruto. PJ/MEI/autônomo: média líquida por mês. "sem": ignorado. */
  income: number;
  /** CLT: data de início no emprego (vazio = já trabalha lá há mais de um mês). */
  startDate?: string;
  /** Custos fixos principais (nome e valor; 100% do usuário). */
  fixed: { name: string; amount: number }[];
  /** Quanto já tem guardado hoje. */
  saved: number;
  /** Mês de hoje (AAAA-MM), para a data de início padrão do CLT. */
  month: string;
}

export const INCOME_TYPE_LABEL: Record<IncomeType, string> = {
  clt: 'CLT (carteira assinada)',
  pj: 'PJ',
  mei: 'MEI',
  autonomo: 'Autônomo / renda variável',
  sem: 'Sem renda fixa agora',
};

export function onboardingData(a: OnboardingAnswers): AppData {
  const d = emptyData();
  d.profile.name = a.name?.trim() ?? '';
  d.settings.initialSavedBalance = Math.max(0, a.saved);
  if (a.incomeType === 'clt' && a.income > 0) {
    d.profile.clt = {
      ...d.profile.clt,
      enabled: true,
      grossSalary: a.income,
      // Sem data informada: começa dois meses antes, para o mês atual já vir cheio (sem proporcional).
      startDate: a.startDate || `${addMonths(a.month, -2)}-01`,
    };
  } else if (a.incomeType !== 'clt' && a.incomeType !== 'sem' && a.income > 0) {
    const kind: RecurringKind = a.incomeType;
    d.profile.recurring = [{ id: uid(), name: INCOME_TYPE_LABEL[a.incomeType].split(' ')[0], kind, amount: a.income, startMonth: null, endMonth: null }];
  }
  d.fixedCosts = a.fixed
    .filter((f) => f.name.trim() && f.amount > 0)
    .map((f): FixedCost => ({ id: uid(), name: f.name.trim(), amount: f.amount, split: { kind: 'mine' }, dueDay: null }));
  return d;
}

