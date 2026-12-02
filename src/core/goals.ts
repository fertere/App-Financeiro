// Metas: juntar um valor até um mês (ou sem prazo). O "Guardar" do plano base zero é a fonte do dinheiro:
// o app mostra quanto cada meta pede por mês e se o "Guardar" do mês cobre a soma. Funções puras.
import { addMonths, monthDiff } from './months';
import { round2, sum } from './money';
import type { AppData, Goal, MonthKey } from './types';
import { zeroBased } from './zeroBased';

export interface GoalStatus {
  goal: Goal;
  saved: number;
  left: number;
  /** 0–1 */
  ratio: number;
  /** Meses até o prazo, contando o mês atual (null = sem prazo). */
  monthsLeft: number | null;
  /** Quanto guardar por mês para chegar no prazo (null = sem prazo ou já atingida). */
  perMonth: number | null;
  /** Prazo já passou e a meta não foi atingida. */
  late: boolean;
  done: boolean;
  /** Sem prazo: em quantos meses chega no ritmo médio dos últimos 3 meses (null = sem ritmo). */
  etaMonths: number | null;
}

export function goalSaved(g: Goal): number {
  return sum(Object.values(g.contributions));
}

export function goalStatus(g: Goal, month: MonthKey): GoalStatus {
  const saved = goalSaved(g);
  const left = Math.max(0, round2(g.target - saved));
  const done = left === 0;
  const monthsLeft = g.targetMonth ? Math.max(0, monthDiff(month, g.targetMonth) + 1) : null;
  const late = !done && !!g.targetMonth && g.targetMonth < month;
  const perMonth = done || monthsLeft === null ? null : monthsLeft === 0 ? left : round2(left / monthsLeft);
  const recent = [1, 2, 3].map((i) => g.contributions[addMonths(month, -i)] ?? 0);
  const pace = sum(recent) / 3;
  const etaMonths = done ? 0 : pace > 0 ? Math.ceil(left / pace) : null;
  return { goal: g, saved, left, ratio: g.target > 0 ? Math.min(1, saved / g.target) : 0, monthsLeft, perMonth, late, done, etaMonths };
}

export interface GoalsPlan {
  goals: GoalStatus[];
  /** Soma do que as metas com prazo pedem neste mês. */
  needed: number;
  /** "Guardar" do plano base zero do mês. */
  saving: number;
  /** saving − needed: > 0 sobra para metas sem prazo; < 0 o plano não cobre os prazos. */
  gap: number;
}

export function goalsPlan(data: AppData, month: MonthKey): GoalsPlan {
  const goals = data.goals.map((g) => goalStatus(g, month)).sort((a, b) => Number(a.done) - Number(b.done) || (a.goal.targetMonth ?? '9999').localeCompare(b.goal.targetMonth ?? '9999'));
  const needed = sum(goals.map((s) => s.perMonth ?? 0));
  const saving = zeroBased(data, month).saving;
  return { goals, needed, saving, gap: round2(saving - needed) };
}

/** Registra (ou corrige) quanto foi guardado para a meta num mês. 0 remove o registro. */
export function contribute(g: Goal, month: MonthKey, amount: number): Goal {
  const contributions = { ...g.contributions };
  if (amount > 0) contributions[month] = round2(amount);
  else delete contributions[month];
  return { ...g, contributions };
}
