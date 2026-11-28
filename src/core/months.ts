import type { DateKey, MonthKey } from './types';

export function toMonthKey(year: number, month1to12: number): MonthKey {
  return `${year}-${String(month1to12).padStart(2, '0')}`;
}

export function parseMonth(m: MonthKey): { year: number; month: number } {
  const [y, mm] = m.split('-').map(Number);
  return { year: y, month: mm };
}

export function addMonths(m: MonthKey, delta: number): MonthKey {
  const { year, month } = parseMonth(m);
  const idx = year * 12 + (month - 1) + delta;
  return toMonthKey(Math.floor(idx / 12), (idx % 12) + 1);
}

/** b − a em meses. */
export function monthDiff(a: MonthKey, b: MonthKey): number {
  const pa = parseMonth(a);
  const pb = parseMonth(b);
  return (pb.year - pa.year) * 12 + (pb.month - pa.month);
}

export function monthOf(d: DateKey): MonthKey {
  return d.slice(0, 7);
}

export function daysInMonth(m: MonthKey): number {
  const { year, month } = parseMonth(m);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function monthsOfYear(year: number): MonthKey[] {
  return Array.from({ length: 12 }, (_, i) => toMonthKey(year, i + 1));
}

/** Mês dentro do intervalo [start, end] (limites opcionais). */
export function inRange(m: MonthKey, start?: MonthKey | null, end?: MonthKey | null): boolean {
  if (start && m < start) return false;
  if (end && m > end) return false;
  return true;
}

const NAMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** 'Jan/27' */
export function monthLabel(m: MonthKey): string {
  const { year, month } = parseMonth(m);
  return `${NAMES[month - 1]}/${String(year).slice(2)}`;
}

/** 'janeiro de 2027' */
export function monthLong(m: MonthKey): string {
  const { year, month } = parseMonth(m);
  return `${LONG[month - 1]} de ${year}`;
}

export function todayKey(now = new Date()): DateKey {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
