import { DEFAULT_TAX, defaultAlertSettings } from './defaults';
import type { AppData } from './types';

/**
 * Versão do formato dos dados. Toda mudança de formato:
 *  1. incrementa SCHEMA_VERSION;
 *  2. adiciona uma função em MIGRATIONS que leva da versão anterior para a nova;
 *  3. ganha um teste em schema.test.ts.
 * As mesmas migrações rodam ao restaurar um backup antigo e ao abrir o banco local.
 */
export const SCHEMA_VERSION = 1;

type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

/** MIGRATIONS[n] leva da versão n para n+1. */
export const MIGRATIONS: Record<number, Migration> = {};

export interface Backup {
  app: 'app-financeiro';
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  data: AppData;
}

export function makeBackup(data: AppData, appVersion: string, now = new Date()): Backup {
  return { app: 'app-financeiro', schemaVersion: SCHEMA_VERSION, appVersion, exportedAt: now.toISOString(), data };
}

export function migrate(
  raw: Record<string, unknown>,
  from: number,
  migrations: Record<number, Migration> = MIGRATIONS,
  to = SCHEMA_VERSION,
): Record<string, unknown> {
  if (from > to) throw new Error(`Backup de versão ${from} é mais novo que o app (versão ${to}). Atualize o app.`);
  let cur = raw;
  for (let v = from; v < to; v++) {
    const m = migrations[v];
    if (!m) throw new Error(`Sem migração da versão ${v} para ${v + 1}.`);
    cur = m(cur);
  }
  return cur;
}

/** Preenche campos ausentes com padrões (tolerância a backups editados à mão). */
function normalize(d: AppData): AppData {
  d.settings.tax = { ...structuredClone(DEFAULT_TAX), ...d.settings.tax };
  d.settings.alerts = { ...defaultAlertSettings(), ...d.settings.alerts };
  d.settings.variableBudgets ??= {};
  d.profile.toConfirm ??= [];
  d.profile.decisions ??= [];
  d.profile.benefits ??= [];
  for (const k of ['fixedCosts', 'debts', 'expenses', 'closings', 'scenarios'] as const) d[k] ??= [];
  return d;
}

export function parseBackup(json: string): AppData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Arquivo não é um JSON válido.');
  }
  const b = parsed as Partial<Backup>;
  if (!b || b.app !== 'app-financeiro' || typeof b.schemaVersion !== 'number' || !b.data)
    throw new Error('Arquivo não é um backup deste app.');
  const data = migrate(b.data as unknown as Record<string, unknown>, b.schemaVersion) as unknown as AppData;
  if (!data.profile || !data.settings) throw new Error('Backup incompleto: faltam perfil ou configurações.');
  return normalize(data);
}
