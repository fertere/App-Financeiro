// Calendário do mês: vencimentos de custos fixos, parcelas e gastos recorrentes. Funções puras.
import { installmentDueDate } from './insights';
import { daysInMonth, inRange } from './months';
import { activeScenario, debtInstallmentIn, fixedBudget, fixedShare } from './projection';
import { recurringDate } from './recurring';
import type { AppData, DateKey, MonthKey } from './types';

export type AgendaKind = 'fixed' | 'installment' | 'recurring';

export interface AgendaItem {
  date: DateKey;
  kind: AgendaKind;
  /** id do custo, da dívida ou do recorrente. */
  refId: string;
  name: string;
  /** Parte do usuário. */
  amount: number;
  /** Parcela: índice 0-based. */
  index?: number;
  /** Parcela paga / recorrente já lançado. */
  done: boolean;
  overdue: boolean;
}

/**
 * Tudo o que vence no mês, por data. Custos fixos sem `dueDay` ficam de fora (aparecem como
 * "sem data" na tela). Parcelas usam o dia limitado a 28 (igual aos alertas).
 */
export function monthAgenda(data: AppData, month: MonthKey, today: DateKey): AgendaItem[] {
  const sc = activeScenario(data);
  const last = daysInMonth(month);
  const day = (d: number) => `${month}-${String(Math.min(Math.max(1, d), last)).padStart(2, '0')}`;
  const out: AgendaItem[] = [];

  for (const c of data.fixedCosts) {
    if (!c.dueDay || !inRange(month, c.startMonth, c.endMonth)) continue;
    const date = day(c.dueDay);
    out.push({ date, kind: 'fixed', refId: c.id, name: c.name, amount: Math.round(fixedBudget(c) * fixedShare(c, sc, month) * 100) / 100, done: false, overdue: false });
  }
  for (const d of data.debts) {
    const i = debtInstallmentIn(d, month);
    if (i === null) continue;
    const date = installmentDueDate(d.startMonth, i, d.dueDay);
    const paid = !!d.paid[i];
    out.push({ date, kind: 'installment', refId: d.id, name: `${d.name} ${i + 1}/${d.count}`, amount: d.installment, index: i, done: paid, overdue: !paid && today > date });
  }
  for (const r of data.recurringExpenses) {
    if (!inRange(month, r.startMonth, r.endMonth)) continue;
    const date = recurringDate(r, month);
    const done = !!r.generatedThrough && r.generatedThrough >= month;
    out.push({ date, kind: 'recurring', refId: r.id, name: r.note || r.category, amount: r.amount, done, overdue: false });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

/** Custos fixos ativos no mês que ainda não têm dia de vencimento. */
export function undatedFixed(data: AppData, month: MonthKey) {
  return data.fixedCosts.filter((c) => !c.dueDay && inRange(month, c.startMonth, c.endMonth));
}

/** Grade do calendário (semanas começando no domingo); null = dia de outro mês. */
export function monthGrid(month: MonthKey): (DateKey | null)[][] {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1).getDay();
  const n = daysInMonth(month);
  const cells: (DateKey | null)[] = [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}
