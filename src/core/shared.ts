// Gastos compartilhados e acerto de contas. Funções puras.
import { round2, sum } from './money';
import type { Expense } from './types';

/** Parte do usuário num gasto (o valor inteiro se não é compartilhado). É o que entra na sobra. */
export function myShare(e: Pick<Expense, 'amount' | 'shared'>): number {
  if (!e.shared) return e.amount;
  const pct = Math.min(100, Math.max(0, e.shared.myPct));
  return round2((e.amount * pct) / 100);
}

/** Quanto a outra pessoa deve ao usuário por este gasto (negativo = o usuário deve a ela). */
export function owedByPartner(e: Pick<Expense, 'amount' | 'shared'>): number {
  if (!e.shared || e.shared.settled) return 0;
  const mine = myShare(e);
  return e.shared.paidBy === 'me' ? round2(e.amount - mine) : round2(-mine);
}

export interface Settlement {
  /** > 0: a outra pessoa deve ao usuário; < 0: o usuário deve a ela. */
  net: number;
  partnerOwes: number;
  iOwe: number;
  /** Gastos compartilhados ainda não acertados, do mais recente ao mais antigo. */
  open: Expense[];
}

export function settlement(expenses: Expense[]): Settlement {
  const open = expenses.filter((e) => e.shared && !e.shared.settled).sort((a, b) => b.date.localeCompare(a.date));
  const vals = open.map(owedByPartner);
  const partnerOwes = sum(vals.filter((v) => v > 0));
  const iOwe = round2(-sum(vals.filter((v) => v < 0)));
  return { net: round2(partnerOwes - iOwe), partnerOwes, iOwe, open };
}

/** Marca como acertados todos os compartilhados em aberto (retorna só os gastos alterados). */
export function settleAll(expenses: Expense[]): Expense[] {
  return expenses.filter((e) => e.shared && !e.shared.settled).map((e) => ({ ...e, shared: { ...e.shared!, settled: true } }));
}
