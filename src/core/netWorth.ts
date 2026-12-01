// Patrimônio líquido = o que você tem − o que você deve, mês a mês. Funções puras.
// Automáticos: saldo guardado (fechamentos) e o que falta pagar das dívidas parceladas.
import { round2, sum } from './money';
import { lastSavedBalance } from './projection';
import { addMonths } from './months';
import type { AppData, MonthKey, NetWorthItem } from './types';

/** Último valor informado até o mês (null se nenhum). */
export function valueAt(item: NetWorthItem, month: MonthKey): number | null {
  const keys = Object.keys(item.values).filter((m) => m <= month).sort();
  return keys.length ? item.values[keys[keys.length - 1]] : null;
}

/** Saldo devedor das dívidas parceladas no fim do mês (parcelas que ainda não venceram até ele + não pagas). */
export function debtBalanceAt(data: AppData, month: MonthKey): number {
  let total = 0;
  for (const d of data.debts) {
    for (let i = 0; i < d.count; i++) {
      const due = addMonths(d.startMonth, i);
      // Até o mês: devido se não pago. Depois do mês: ainda vai vencer.
      if (due > month || !d.paid[i]) total += d.installment;
    }
  }
  return round2(total);
}

export interface NetWorthLine {
  id: string;
  name: string;
  kind: 'asset' | 'liability';
  value: number;
  auto?: boolean;
}

export interface NetWorthPoint {
  month: MonthKey;
  assets: number;
  liabilities: number;
  net: number;
}

export function netWorthAt(data: AppData, month: MonthKey): { lines: NetWorthLine[]; point: NetWorthPoint } {
  const saved = lastSavedBalance(data, month);
  const lines: NetWorthLine[] = [{ id: 'auto-saved', name: 'Saldo guardado', kind: 'asset', value: saved.value, auto: true }];
  const debt = debtBalanceAt(data, month);
  if (debt > 0) lines.push({ id: 'auto-debts', name: 'Dívidas parceladas (a pagar)', kind: 'liability', value: debt, auto: true });
  for (const it of data.netWorthItems) {
    const v = valueAt(it, month);
    if (v !== null) lines.push({ id: it.id, name: it.name, kind: it.kind, value: v });
  }
  const assets = sum(lines.filter((l) => l.kind === 'asset').map((l) => l.value));
  const liabilities = sum(lines.filter((l) => l.kind === 'liability').map((l) => l.value));
  return { lines, point: { month, assets, liabilities, net: round2(assets - liabilities) } };
}

/** Evolução dos últimos `n` meses até `month`. */
export function netWorthSeries(data: AppData, month: MonthKey, n = 12): NetWorthPoint[] {
  return Array.from({ length: n }, (_, i) => netWorthAt(data, addMonths(month, i - n + 1)).point);
}

/** Variação do patrimônio contra `months` meses antes. */
export function netWorthChange(data: AppData, month: MonthKey, months = 1): number {
  return round2(netWorthAt(data, month).point.net - netWorthAt(data, addMonths(month, -months)).point.net);
}
