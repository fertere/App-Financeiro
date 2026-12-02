// Preferências deste aparelho (tema, esconder valores, lembretes, bloqueio, backup automático). Ficam no
// localStorage, fora do esquema de dados e do backup: são escolhas do aparelho, não dados financeiros.
import { useSyncExternalStore } from 'react';
import { DEFAULT_REMINDERS, type ReminderPrefs } from '../core/reminders';
import { applySystemBars } from './platform';

export type ThemePref = 'system' | 'light' | 'dark';
export type Accent = 'teal' | 'blue' | 'violet' | 'pink' | 'orange';
export interface UiPrefs {
  theme: ThemePref;
  accent: Accent;
  hideValues: boolean;
  reminders: ReminderPrefs;
  /** Bloqueio: hash do PIN (nunca o PIN), sal e se usa biometria. null = sem bloqueio. */
  lock: { pinHash: string; salt: string; length: number; biometric: boolean } | null;
  autoBackup: boolean;
  /**
   * Senha dos backups (manual e automático). Fica só no armazenamento privado do app; serve para que o
   * arquivo que sai do app (Documentos, Drive, WhatsApp) não seja legível. null = backup sem senha.
   */
  backupPassword: string | null;
  /** Sugestões de assinatura dispensadas (chave de core/subscriptions). */
  dismissedSubs: string[];
}

const KEY = 'financas.ui';
const DEFAULTS: UiPrefs = { theme: 'system', accent: 'teal', hideValues: false, reminders: DEFAULT_REMINDERS, lock: null, autoBackup: true, backupPassword: null, dismissedSubs: [] };

function read(): UiPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<UiPrefs>) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

let current = read();
const listeners = new Set<() => void>();
const darkQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

export function resolvedTheme(p: UiPrefs = current): 'light' | 'dark' {
  if (p.theme !== 'system') return p.theme;
  return darkQuery?.matches ? 'dark' : 'light';
}

/** Aplica o tema no <html> (data-theme), na meta theme-color e nas barras do sistema no APK. */
function applyTheme() {
  const t = resolvedTheme();
  const root = document.documentElement;
  root.dataset.theme = t;
  root.dataset.accent = current.accent;
  root.style.colorScheme = t;
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg || (t === 'dark' ? '#0b1120' : '#f4f6f8'));
  void applySystemBars(t);
}

export function setPrefs(patch: Partial<UiPrefs>) {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* modo privado: vale só nesta sessão */
  }
  applyTheme();
  listeners.forEach((l) => l());
}

export function initPrefs() {
  applyTheme();
  darkQuery?.addEventListener('change', () => {
    if (current.theme === 'system') {
      applyTheme();
      listeners.forEach((l) => l());
    }
  });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function usePrefs(): UiPrefs {
  return useSyncExternalStore(subscribe, () => current);
}

export const THEME_LABEL: Record<ThemePref, string> = { system: 'Sistema', light: 'Claro', dark: 'Escuro' };
export const nextTheme = (t: ThemePref): ThemePref => (t === 'system' ? 'light' : t === 'light' ? 'dark' : 'system');

export const ACCENTS: [Accent, string][] = [
  ['teal', 'Verde-água'],
  ['blue', 'Azul'],
  ['violet', 'Violeta'],
  ['pink', 'Rosa'],
  ['orange', 'Laranja'],
];

/** Leitura fora do React (lembretes, widget, backup). */
export const getPrefs = (): UiPrefs => current;
