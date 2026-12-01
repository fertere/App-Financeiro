import alertRules from '../rules/alerts.json';
import { formatBRL, round2 } from './money';
import { addMonths, monthLabel, monthOf } from './months';
import { categoryBudgets } from './budget';
import { activeScenario, projectMonth, sortedClosings, variableSpendByCategory, realizeMonth } from './projection';
import type { AppData, DateKey, Expense, MonthKey } from './types';

export type Severity = 'info' | 'warning' | 'danger';

export interface AlertRule {
  id: string;
  kind: string;
  severity: Severity;
  title: string;
  message: string;
  enabled: boolean;
  threshold?: number;
}

/** O que o alerta aponta, para a interface oferecer uma ação direta (o núcleo não sabe de telas). */
export type AlertTarget =
  | { kind: 'debtInstallment'; debtId: string; index: number }
  | { kind: 'month'; month: MonthKey }
  | { kind: 'category'; category: string; month: MonthKey }
  | { kind: 'expense'; expenseId: string; month: MonthKey };

export interface Alert {
  key: string;
  ruleId: string;
  severity: Severity;
  title: string;
  message: string;
  target?: AlertTarget;
}

export const ALERT_RULES = alertRules as AlertRule[];

type Ctx = { data: AppData; today: DateKey; month: MonthKey; rule: AlertRule; threshold?: number };
type Hit = { key: string; vars: Record<string, string | number>; target?: AlertTarget };

function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

/** Sobra média prevista dos próximos 12 meses (base para "quantos meses de sobra"). */
export function averageSurplus(data: AppData, from: MonthKey): number {
  const sc = activeScenario(data);
  const values = Array.from({ length: 12 }, (_, i) => projectMonth(data, sc, addMonths(from, i)).totals.surplus);
  return round2(values.reduce((a, b) => a + b, 0) / values.length);
}

/** Quantos meses de sobra uma compra consome (null se a sobra média não é positiva). */
export function monthsOfSurplus(data: AppData, amount: number, from: MonthKey): number | null {
  const avg = averageSurplus(data, from);
  return avg > 0 ? Math.round((amount / avg) * 10) / 10 : null;
}

export function isBigPurchase(data: AppData, e: Pick<Expense, 'amount'>): boolean {
  const cfg = data.settings.alerts['big-purchase'];
  const rule = ALERT_RULES.find((r) => r.id === 'big-purchase');
  const threshold = cfg?.threshold ?? rule?.threshold ?? 500;
  return (cfg?.enabled ?? true) && e.amount >= threshold;
}

const evaluators: Record<string, (ctx: Ctx) => Hit[]> = {
  negativeSurplus: ({ data, month }) => {
    const s = projectMonth(data, activeScenario(data), month).totals.surplus;
    return s < 0 ? [{ key: month, vars: { month: monthLabel(month), value: formatBRL(s) }, target: { kind: 'month', month } }] : [];
  },

  fixedOverCeiling: ({ data }) => {
    const last = sortedClosings(data).at(-1);
    if (!last) return [];
    const r = realizeMonth(data, activeScenario(data), last.month, last);
    return r.fixed
      .filter((f) => f.total > f.budget)
      .map((f) => ({
        key: `${last.month}-${f.costId}`,
        vars: { name: f.name, month: monthLabel(last.month), value: formatBRL(f.total), budget: formatBRL(f.budget) },
        target: { kind: 'month' as const, month: last.month },
      }));
  },

  variableAboveAverage: ({ data, month }) => {
    const spend = (m: MonthKey) => variableSpendByCategory(data, m);
    const avg3 = (m: MonthKey, cat: string) =>
      [1, 2, 3].reduce((a, i) => a + (spend(addMonths(m, -i))[cat] ?? 0), 0) / 3;
    const prev = addMonths(month, -1);
    // Só compara meses com 3 meses completos de histórico no app (evita falso alarme no início).
    const firstMonth = data.expenses.reduce<MonthKey | null>((min, e) => {
      const m = monthOf(e.date);
      return !min || m < min ? m : min;
    }, null);
    if (!firstMonth || addMonths(prev, -3) < firstMonth) return [];
    const hits: Hit[] = [];
    for (const cat of data.settings.categories) {
      const above = (m: MonthKey) => {
        const a = avg3(m, cat);
        return a > 0 && (spend(m)[cat] ?? 0) > a;
      };
      if (above(month) && above(prev))
        hits.push({
          key: `${month}-${cat}`,
          vars: { name: cat, months: `${monthLabel(prev)} e ${monthLabel(month)}` },
          target: { kind: 'category', category: cat, month },
        });
    }
    return hits;
  },

  savingsFalling: ({ data }) => {
    const list = sortedClosings(data);
    if (list.length < 2) return [];
    const [a, b] = list.slice(-2);
    return b.savedBalance < a.savedBalance
      ? [{ key: b.month, vars: { month: monthLabel(b.month), value: formatBRL(b.savedBalance), previous: formatBRL(a.savedBalance) }, target: { kind: 'month', month: b.month } }]
      : [];
  },

  debtOverdue: ({ data, today }) => {
    const hits: Hit[] = [];
    for (const d of data.debts) {
      for (let i = 0; i < d.count; i++) {
        if (d.paid[i]) continue;
        const m = addMonths(d.startMonth, i);
        const due = `${m}-${String(Math.min(d.dueDay, 28)).padStart(2, '0')}`;
        if (today > due)
          hits.push({ key: `${d.id}-${i}`, vars: { name: d.name, n: i + 1, month: monthLabel(m) }, target: { kind: 'debtInstallment', debtId: d.id, index: i } });
      }
    }
    return hits;
  },

  // Categoria com orçamento que passou do limite (padrão 80%). Acima de 100% continua avisando.
  budgetNear: ({ data, month, threshold }) =>
    categoryBudgets(data, month, threshold ?? 0.8)
      .filter((b) => b.state !== 'ok')
      .map((b) => ({
        key: `${month}-${b.category}`,
        vars: { name: b.category, pct: Math.round(b.ratio * 100), month: monthLabel(month), spent: formatBRL(b.spent), budget: formatBRL(b.budget) },
        target: { kind: 'category' as const, category: b.category, month },
      })),

  bigPurchase: ({ data, month }) =>
    data.expenses
      .filter((e) => monthOf(e.date) === month && isBigPurchase(data, e))
      .map((e) => {
        const n = monthsOfSurplus(data, e.amount, month);
        return {
          key: e.id,
          vars: { name: e.note || e.category, value: formatBRL(e.amount), months: n === null ? '—' : String(n).replace('.', ',') },
          target: { kind: 'expense' as const, expenseId: e.id, month },
        };
      }),
};

export function evaluateAlerts(data: AppData, today: DateKey): Alert[] {
  const month = monthOf(today);
  const out: Alert[] = [];
  for (const rule of ALERT_RULES) {
    const cfg = data.settings.alerts[rule.id];
    if (!(cfg?.enabled ?? rule.enabled)) continue;
    const ev = evaluators[rule.kind];
    if (!ev) continue;
    for (const h of ev({ data, today, month, rule, threshold: cfg?.threshold ?? rule.threshold })) {
      out.push({
        key: `${rule.id}:${h.key}`,
        ruleId: rule.id,
        severity: rule.severity,
        title: rule.title,
        message: fill(rule.message, h.vars),
        target: h.target,
      });
    }
  }
  return out;
}
