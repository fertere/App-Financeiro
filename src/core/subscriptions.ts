// Detecta gastos que se repetem todo mês (assinaturas) e ainda não são recorrentes. Funções puras.
import { round2 } from './money';
import { addMonths, monthDiff, monthOf } from './months';
import { fold } from './search';
import type { DateKey, Expense, RecurringExpense } from './types';

export interface SubscriptionHint {
  key: string;
  note: string;
  category: string;
  /** Valor mais recente. */
  amount: number;
  /** Dia mais comum. */
  day: number;
  months: string[];
}

/** Nome normalizado para agrupar ("Netflix.com 123" ~ "NETFLIX.COM 456"). */
export const subscriptionKey = (e: Pick<Expense, 'note' | 'category'>) =>
  `${fold(e.note || e.category).replace(/[0-9*#/.-]+/g, ' ').replace(/\s+/g, ' ').trim()}|${e.category}`;

/**
 * Candidatos: mesmo nome + categoria, valor parecido (±15% do mais recente), em pelo menos
 * `minMonths` meses diferentes dentro dos últimos 6, incluindo o mês atual ou o anterior.
 * Ignora o que já veio de um recorrente ou foi dispensado.
 */
export function detectSubscriptions(expenses: Expense[], recurring: RecurringExpense[], today: DateKey, dismissed: string[] = [], minMonths = 3): SubscriptionHint[] {
  const cur = monthOf(today);
  const from = addMonths(cur, -5);
  const known = new Set(recurring.map((r) => subscriptionKey(r)));
  const groups = new Map<string, Expense[]>();
  for (const e of expenses) {
    if (e.recurringId || monthOf(e.date) < from || e.date > today) continue;
    const k = subscriptionKey(e);
    if (known.has(k) || dismissed.includes(k)) continue;
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  const out: SubscriptionHint[] = [];
  for (const [key, list] of groups) {
    const sorted = [...list].sort((a, b) => b.date.localeCompare(a.date));
    const last = sorted[0];
    const similar = sorted.filter((e) => Math.abs(e.amount - last.amount) <= last.amount * 0.15);
    const months = [...new Set(similar.map((e) => monthOf(e.date)))].sort();
    if (months.length < minMonths || monthDiff(months[months.length - 1], cur) > 1) continue;
    const days = similar.map((e) => Number(e.date.slice(8)));
    const day = mode(days);
    out.push({ key, note: last.note || last.category, category: last.category, amount: round2(last.amount), day, months });
  }
  return out.sort((a, b) => b.amount - a.amount);
}

function mode(v: number[]): number {
  const n = new Map<number, number>();
  for (const x of v) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

/** Recorrente criado a partir de uma sugestão (o mês atual já lançado conta como gerado). */
export function hintToRecurring(h: SubscriptionHint, id: string, today: DateKey): RecurringExpense {
  const cur = monthOf(today);
  const hasCurrent = h.months.includes(cur);
  return { id, amount: h.amount, category: h.category, note: h.note, tags: [], day: h.day, startMonth: cur, generatedThrough: hasCurrent ? cur : addMonths(cur, -1) };
}
