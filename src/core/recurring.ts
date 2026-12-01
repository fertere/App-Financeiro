// Gastos recorrentes: o app gera o lançamento de cada mês no dia marcado. Funções puras.
import { addMonths, daysInMonth, inRange, monthOf } from './months';
import type { DateKey, Expense, MonthKey, RecurringExpense } from './types';

/** Data do lançamento no mês (dia limitado ao último dia do mês). */
export function recurringDate(r: Pick<RecurringExpense, 'day'>, month: MonthKey): DateKey {
  const d = Math.min(Math.max(1, r.day), daysInMonth(month));
  return `${month}-${String(d).padStart(2, '0')}`;
}

export interface RecurringRun {
  /** Lançamentos a criar. */
  expenses: Expense[];
  /** Recorrentes com `generatedThrough` atualizado. */
  updated: RecurringExpense[];
}

/**
 * Lançamentos devidos até `today`: para cada recorrente, cada mês depois de `generatedThrough`
 * (ou desde o início) cuja data já chegou. Idempotente: rodar de novo no mesmo dia não gera nada.
 * `makeId` é injetado para o teste ser determinístico.
 */
export function dueRecurring(list: RecurringExpense[], today: DateKey, makeId: () => string, now = new Date().toISOString()): RecurringRun {
  const expenses: Expense[] = [];
  const updated: RecurringExpense[] = [];
  const cur = monthOf(today);
  for (const r of list) {
    let m = r.generatedThrough ? addMonths(r.generatedThrough, 1) : r.startMonth;
    let last = r.generatedThrough;
    while (m <= cur && inRange(m, r.startMonth, r.endMonth)) {
      const date = recurringDate(r, m);
      if (date > today) break;
      expenses.push({
        id: makeId(),
        date,
        amount: r.amount,
        category: r.category,
        note: r.note,
        tags: r.tags ?? [],
        shared: null,
        recurringId: r.id,
        createdAt: now,
        externalId: null,
      });
      last = m;
      m = addMonths(m, 1);
    }
    if (last !== r.generatedThrough) updated.push({ ...r, generatedThrough: last });
  }
  return { expenses, updated };
}

/** Total dos recorrentes ativos num mês (para mostrar o compromisso mensal). */
export function recurringMonthlyTotal(list: RecurringExpense[], month: MonthKey): number {
  return list.filter((r) => inRange(month, r.startMonth, r.endMonth)).reduce((a, r) => a + r.amount, 0);
}
