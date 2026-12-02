import taxDefaults from '../rules/tax-2026.json';
import alertRules from '../rules/alerts.json';
import categories from '../rules/categories.json';
import type { AppData, Profile, Scenario, Settings, TaxParams } from './types';

export const DEFAULT_TAX: TaxParams = taxDefaults as TaxParams;

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function defaultAlertSettings(): Settings['alerts'] {
  return Object.fromEntries(
    alertRules.map((r) => [r.id, { enabled: r.enabled, ...('threshold' in r ? { threshold: r.threshold } : {}) }]),
  );
}

export function defaultSettings(activeScenarioId: string): Settings {
  return {
    id: 'main',
    tax: structuredClone(DEFAULT_TAX),
    referenceYieldMonthly: 0.01,
    categories: [...categories],
    variableBudgets: {},
    activeScenarioId,
    initialSavedBalance: 0,
    alerts: defaultAlertSettings(),
    partnerName: '',
    categoryRules: [],
  };
}

export function emptyProfile(): Profile {
  return {
    id: 'main',
    name: '',
    clt: {
      enabled: false,
      grossSalary: 0,
      startDate: '',
      healthPlan: 0,
      mealVoucherMonthly: 0,
      mealVoucherDiscountPct: 0,
      otherDeductions: [],
      receives13th: true,
    },
    recurring: [],
    eventual: [],
    benefits: [],
    toConfirm: [],
    decisions: [],
  };
}

export function defaultScenarios(): Scenario[] {
  return [
    { id: 'base', name: 'Base', applySplits: true, include13th: true, includePlr: true, includeOtherEventual: true },
  ];
}

export function emptyData(): AppData {
  const scenarios = defaultScenarios();
  return {
    profile: emptyProfile(),
    settings: defaultSettings(scenarios[0].id),
    fixedCosts: [],
    debts: [],
    expenses: [],
    closings: [],
    scenarios,
    recurringExpenses: [],
    budgetPlans: [],
    netWorthItems: [],
    goals: [],
  };
}
