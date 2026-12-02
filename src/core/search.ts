// Busca e filtro de lançamentos. Funções puras.
import type { DateKey, Expense } from './types';

export interface ExpenseFilter {
  /** Texto livre: procura na nota, na categoria e nas tags (sem diferenciar acento/maiúscula). */
  text?: string;
  categories?: string[];
  tags?: string[];
  min?: number | null;
  max?: number | null;
  from?: DateKey | null;
  to?: DateKey | null;
  /** true = só compartilhados. */
  sharedOnly?: boolean;
}

export const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function isEmptyFilter(f: ExpenseFilter): boolean {
  return !f.text?.trim() && !f.categories?.length && !f.tags?.length && f.min == null && f.max == null && !f.from && !f.to && !f.sharedOnly;
}

export function matchesFilter(e: Expense, f: ExpenseFilter): boolean {
  if (f.categories?.length && !f.categories.includes(e.category)) return false;
  if (f.tags?.length && !f.tags.every((t) => e.tags?.includes(t))) return false;
  if (f.min != null && e.amount < f.min) return false;
  if (f.max != null && e.amount > f.max) return false;
  if (f.from && e.date < f.from) return false;
  if (f.to && e.date > f.to) return false;
  if (f.sharedOnly && !e.shared) return false;
  const q = fold(f.text ?? '');
  if (q) {
    const hay = fold([e.note ?? '', e.category, ...(e.tags ?? [])].join(' '));
    if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  return true;
}

/** Filtra e ordena do mais recente ao mais antigo (mesmo dia: o incluído por último primeiro). */
export function filterExpenses(list: Expense[], f: ExpenseFilter): Expense[] {
  return list.filter((e) => matchesFilter(e, f)).sort(byRecent);
}

export function byRecent(a: Expense, b: Expense): number {
  return b.date.localeCompare(a.date) || (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
}

/** Todas as tags usadas, da mais usada para a menos. */
export function allTags(list: Expense[]): string[] {
  const n = new Map<string, number>();
  for (const e of list) for (const t of e.tags ?? []) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}

/** "#viagem #casa" → ['viagem', 'casa'] (minúsculas, sem duplicar). */
export function parseTags(s: string): string[] {
  return [...new Set(s.split(/[\s,#]+/).map((t) => t.trim().toLowerCase()).filter(Boolean))];
}

/** Troca a categoria dos lançamentos escolhidos (edição em lote). Devolve só os que mudaram. */
export function recategorize(expenses: Expense[], ids: ReadonlySet<string>, category: string): Expense[] {
  return expenses.filter((e) => ids.has(e.id) && e.category !== category).map((e) => ({ ...e, category }));
}

/** Lançamentos em CSV (separador `;`, decimal com vírgula: abre direto no Excel/Sheets em português). */
export function expensesToCsv(list: Expense[], myShareOf: (e: Expense) => number): string {
  const esc = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const num = (v: number) => v.toFixed(2).replace('.', ',');
  const rows = [...list]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => [e.date.split('-').reverse().join('/'), num(e.amount), num(myShareOf(e)), e.category, e.note ?? '', (e.tags ?? []).map((t) => '#' + t).join(' '), e.shared ? 'sim' : 'não'].map(esc).join(';'));
  return ['Data;Valor;Sua parte;Categoria;Nota;Tags;Dividido', ...rows].join('\n') + '\n';
}
