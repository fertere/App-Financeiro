// Recursos do aparelho: lembretes, backup automático, widget, atalho e biometria.
// No APK usa plugins do Capacitor; na PWA, o que o navegador permite. O núcleo (/core) só planeja.
import { registerPlugin } from '@capacitor/core';
import { AUTO_BACKUP_PREFIX, autoBackupName, backupsToPrune, needsAutoBackup, quickHash } from '../core/backups';
import { monthLabel, monthOf, todayKey } from '../core/months';
import { activeScenario, projectMonth } from '../core/projection';
import { planReminders } from '../core/reminders';
import { makeBackup } from '../core/schema';
import { encryptBackup } from '../core/backupCrypto';
import type { AppData } from '../core/types';
import { formatBRL } from '../core/money';
import { isNative } from './platform';
import { getPrefs } from './prefs';

const LAST_HASH = 'financas.autobackup.hash';
const LAST_INFO = 'financas.autobackup.info';
const FOLDER = 'Financas';

// ---------- Lembretes ----------

/** Reagenda todos os lembretes locais (APK). Chamado ao abrir o app e quando os dados mudam. */
export async function syncReminders(data: AppData): Promise<'ok' | 'denied' | 'unsupported'> {
  if (!isNative) return 'unsupported';
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const prefs = getPrefs().reminders;
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const plan = planReminders(data, todayKey(now), hhmm, prefs);
  if (!plan.length) return 'ok';
  let perm = await LocalNotifications.checkPermissions();
  if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') perm = await LocalNotifications.requestPermissions();
  if (perm.display !== 'granted') return 'denied';
  await LocalNotifications.schedule({
    notifications: plan.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      schedule: { at: new Date(r.at), allowWhileIdle: true },
      extra: { route: r.route },
    })),
  });
  return 'ok';
}

/** Tocar numa notificação abre a tela dela. */
export async function initNotificationTaps() {
  if (!isNative) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  await LocalNotifications.addListener('localNotificationActionPerformed', (a) => {
    const route = (a.notification.extra as { route?: string } | undefined)?.route;
    if (route) location.hash = route;
  });
}

// ---------- Backup automático ----------

export interface AutoBackupInfo {
  at: string;
  where: string;
}

export function lastAutoBackup(): AutoBackupInfo | null {
  try {
    return JSON.parse(localStorage.getItem(LAST_INFO) ?? 'null');
  } catch {
    return null;
  }
}

/**
 * Grava um backup .json por dia quando os dados mudam, mantendo os 7 mais recentes.
 * APK: pasta Documentos/Financas (sobrevive a desinstalar o app). PWA: cópias dentro do navegador
 * (o navegador não deixa gravar arquivo sozinho; dá para baixar cada cópia em Configurações).
 */
export async function runAutoBackup(data: AppData): Promise<AutoBackupInfo | null> {
  if (!getPrefs().autoBackup) return null;
  const plain = JSON.stringify(makeBackup(data, __APP_VERSION__), null, 1);
  const pw = getPrefs().backupPassword;
  const hash = quickHash(JSON.stringify(data) + (pw ? ':cifrado' : ''));
  let last: string | null = null;
  try {
    last = localStorage.getItem(LAST_HASH);
  } catch {
    /* sem localStorage: grava sempre */
  }
  if (!needsAutoBackup(last, hash)) return null;
  const name = autoBackupName(todayKey());
  const json = pw ? await encryptBackup(plain, pw) : plain;
  const where = isNative ? await writeNative(name, json) : await writeLocal(name, json);
  const info = { at: new Date().toISOString(), where };
  try {
    localStorage.setItem(LAST_HASH, hash);
    localStorage.setItem(LAST_INFO, JSON.stringify(info));
  } catch {
    /* ignora */
  }
  return info;
}

async function writeNative(name: string, json: string): Promise<string> {
  const { Directory, Encoding, Filesystem } = await import('@capacitor/filesystem');
  // Documentos é público (sobrevive a desinstalar); se o aparelho recusar, usa a pasta do app.
  for (const [directory, label] of [[Directory.Documents, `Documentos/${FOLDER}`], [Directory.Data, 'pasta interna do app']] as const) {
    try {
      await Filesystem.writeFile({ path: `${FOLDER}/${name}`, data: json, directory, encoding: Encoding.UTF8, recursive: true });
      const { files } = await Filesystem.readdir({ path: FOLDER, directory });
      for (const old of backupsToPrune(files.map((f) => f.name))) await Filesystem.deleteFile({ path: `${FOLDER}/${old}`, directory });
      return label;
    } catch {
      /* tenta o próximo */
    }
  }
  throw new Error('Não foi possível gravar o backup automático.');
}

// PWA: banco separado só para as cópias (fora do esquema de dados do app).
function localDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open('app-financeiro-backups', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'name' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function writeLocal(name: string, json: string): Promise<string> {
  const db = await localDb();
  const names = await listLocalBackups();
  await new Promise<void>((res, rej) => {
    const tx = db.transaction('files', 'readwrite');
    const st = tx.objectStore('files');
    st.put({ name, json });
    for (const old of backupsToPrune([...new Set([...names, name])])) st.delete(old);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
  return 'cópias neste navegador';
}

export async function listLocalBackups(): Promise<string[]> {
  if (isNative) return [];
  const db = await localDb();
  return new Promise((res) => {
    const r = db.transaction('files').objectStore('files').getAllKeys();
    r.onsuccess = () => res((r.result as string[]).filter((n) => n.startsWith(AUTO_BACKUP_PREFIX)).sort().reverse());
    r.onerror = () => res([]);
  });
}

export async function readLocalBackup(name: string): Promise<string | null> {
  const db = await localDb();
  return new Promise((res) => {
    const r = db.transaction('files').objectStore('files').get(name);
    r.onsuccess = () => res((r.result as { json: string } | undefined)?.json ?? null);
    r.onerror = () => res(null);
  });
}

// ---------- Widget (APK) ----------

interface WidgetBridgePlugin {
  update(opts: { title: string; value: string; sub: string; negative: boolean }): Promise<void>;
}
const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge');

/** Atualiza o widget da tela inicial com a sobra prevista do mês (respeita "esconder valores"). */
export async function updateWidget(data: AppData) {
  if (!isNative) return;
  const month = monthOf(todayKey());
  const t = projectMonth(data, activeScenario(data), month).totals;
  const hide = getPrefs().hideValues;
  try {
    await WidgetBridge.update({
      title: `Sobra de ${monthLabel(month)}`,
      value: hide ? 'R$ ••••' : formatBRL(t.surplus),
      sub: hide ? '' : `Entra ${formatBRL(t.income)} · sai ${formatBRL(t.out)}`,
      negative: t.surplus < 0,
    });
  } catch {
    /* APK antigo sem o plugin */
  }
}

// ---------- Atalho "Lançar gasto" (ícone segurado, widget, PWA) ----------

/** Abre o lançamento quando o app é aberto por `financas://lancar` (APK) ou `#/lancar` (PWA). */
export async function initDeepLinks(openAdd: () => void, openWithText: (text: string) => void) {
  const handle = (url: string) => {
    if (/lancar/.test(url)) {
      // financas://lancar?texto=… vem do "Compartilhar → Finanças" (MainActivity converte o ACTION_SEND).
      const texto = new URL(url.replace(/^financas:\/\//, 'https://x/')).searchParams.get('texto');
      if (texto) openWithText(texto);
      else openAdd();
      return true;
    }
    return false;
  };
  if (location.hash.startsWith('#/lancar')) {
    history.replaceState(null, '', '#/');
    openAdd();
  }
  // PWA instalada: share_target do manifest abre ./?texto=…&titulo=…
  const q = new URLSearchParams(location.search);
  const shared = [q.get('titulo'), q.get('texto')].filter(Boolean).join(' ');
  if (shared) {
    history.replaceState(null, '', location.pathname + '#/');
    openWithText(shared);
  }
  if (!isNative) return;
  const { App } = await import('@capacitor/app');
  const launch = await App.getLaunchUrl();
  if (launch?.url) handle(launch.url);
  await App.addListener('appUrlOpen', ({ url }) => void handle(url));
}

// ---------- Biometria (APK) ----------

export async function biometryAvailable(): Promise<boolean> {
  if (!isNative) return false;
  try {
    const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth');
    return (await BiometricAuth.checkBiometry()).isAvailable;
  } catch {
    return false;
  }
}

export async function biometryUnlock(): Promise<boolean> {
  try {
    const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth');
    await BiometricAuth.authenticate({ reason: 'Desbloquear o Finanças', androidTitle: 'Finanças', androidSubtitle: 'Use a digital ou o rosto', cancelTitle: 'Usar PIN', allowDeviceCredential: false });
    return true;
  } catch {
    return false;
  }
}
