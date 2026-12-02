// Tela de bloqueio por PIN (e biometria no APK). O PIN nunca é salvo: só o hash com sal (core/lock.ts).
import { useEffect, useState, useSyncExternalStore } from 'react';
import { shouldRelock, verifyPin } from '../core/lock';
import { Icon } from './icons';
import { biometryUnlock } from './native';
import { haptic, isNative } from './platform';
import { getPrefs, setPrefs } from './prefs';

let locked = !!getPrefs().lock;
let hiddenAt: number | null = null;
const subs = new Set<() => void>();
const set = (v: boolean) => {
  locked = v;
  subs.forEach((l) => l());
};
export const useLocked = () =>
  useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => locked,
  );

/** Bloqueia de novo ao voltar depois de 1 minuto em segundo plano. */
export function initLock() {
  document.addEventListener('visibilitychange', () => {
    if (!getPrefs().lock) return;
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (shouldRelock(hiddenAt, Date.now())) set(true);
  });
}
export const unlock = () => set(false);

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'] as const;

export function LockScreen() {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState(false);
  const cfg = getPrefs().lock!;
  const bio = isNative && cfg.biometric;

  async function tryBio() {
    if (await biometryUnlock()) {
      void haptic('success');
      unlock();
    }
  }
  useEffect(() => {
    if (bio) void tryBio();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function check(p: string) {
    if (p.length < cfg.length) return;
    const v = await verifyPin(p, cfg.salt, cfg.pinHash);
    if (v.ok) {
      if (v.upgraded) setPrefs({ lock: { ...cfg, pinHash: v.upgraded } });
      void haptic('success');
      unlock();
      return;
    }
    setErr(true);
    void haptic();
    setTimeout(() => {
      setPin('');
      setErr(false);
    }, 450);
  }

  function press(k: (typeof KEYS)[number]) {
    if (k === 'bio') return void tryBio();
    void haptic();
    setErr(false);
    if (k === 'del') return setPin((p) => p.slice(0, -1));
    if (pin.length >= cfg.length) return;
    const next = pin + k;
    setPin(next);
    void check(next);
  }

  return (
    <div className="lock" role="dialog" aria-modal="true" aria-label="App bloqueado">
      <div className="lock-ico"><Icon name="lock" size={32} /></div>
      <h1>Finanças</h1>
      <p className="muted">Digite seu PIN</p>
      <div className={`pin-dots ${err ? 'err' : ''}`} aria-live="polite" aria-label={`${pin.length} dígitos`}>
        {Array.from({ length: cfg.length }, (_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}
      </div>
      <div className="keypad lock-pad">
        {KEYS.map((k) =>
          k === 'bio' ? (
            bio ? <button key={k} onClick={() => press(k)} aria-label="Usar biometria"><Icon name="fingerprint" /></button> : <span key={k} />
          ) : (
            <button key={k} onClick={() => press(k)} aria-label={k === 'del' ? 'Apagar dígito' : k}>
              {k === 'del' ? <Icon name="delete" /> : k}
            </button>
          ),
        )}
      </div>
      <p className="muted small center lock-hint">Esqueceu? Desinstalar ou limpar os dados do app apaga o bloqueio e os dados. Mantenha o backup automático ligado.</p>
    </div>
  );
}
