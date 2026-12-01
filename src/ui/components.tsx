import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { AppData } from '../core/types';
import { formatBRL } from '../core/money';
import { Icon } from './icons';
import { usePrefs } from './prefs';

export const DataContext = createContext<AppData | null>(null);
export function useData(): AppData {
  const d = useContext(DataContext);
  if (!d) throw new Error('DataContext ausente');
  return d;
}

/** Aceita "1.234,56", "1234,56" ou "1234.56". */
export function parseMoney(s: string): number | null {
  const t = s.trim().replace(/\s|R\$/g, '');
  if (!t) return null;
  const norm = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  const n = Number(norm);
  return Number.isFinite(n) ? n : null;
}

function fmtInput(v: number | null | undefined): string {
  if (v === null || v === undefined) return '';
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function MoneyInput(props: {
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  placeholder?: string;
  autoFocus?: boolean;
  id?: string;
}) {
  const [text, setText] = useState(fmtInput(props.value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(fmtInput(props.value));
  }, [props.value, focused]);
  return (
    <input
      id={props.id}
      className="input money"
      inputMode="decimal"
      placeholder={props.placeholder ?? '0,00'}
      autoFocus={props.autoFocus}
      value={text}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        setText(fmtInput(props.value));
      }}
      onChange={(e) => {
        setText(e.target.value);
        props.onChange(parseMoney(e.target.value));
      }}
    />
  );
}

export function Field(props: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{props.label}</span>
      {props.children}
      {props.hint && <span className="field-hint">{props.hint}</span>}
    </label>
  );
}

export function Card(props: { title?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={`card ${props.className ?? ''}`}>
      {(props.title || props.actions) && (
        <header className="card-head">
          {props.title && <h2>{props.title}</h2>}
          {props.actions}
        </header>
      )}
      {props.children}
    </section>
  );
}

export const HIDDEN = 'R$ ••••';

/** Formatação que respeita "esconder valores". */
export function useBRL(): (v: number) => string {
  const { hideValues } = usePrefs();
  return hideValues ? () => HIDDEN : formatBRL;
}

export function Money({ v, signed, animate }: { v: number; signed?: boolean; animate?: boolean }) {
  const fmt = useBRL();
  const shown = useCountUp(v, !!animate);
  const cls = signed ? (v < 0 ? 'neg' : 'pos') : '';
  return <span className={`num ${cls}`}>{fmt(animate ? shown : v)}</span>;
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Anima um número até o novo valor (ease-out, ~450 ms). Sem animação se o sistema pede movimento reduzido. */
export function useCountUp(target: number, enabled = true): number {
  const [value, setValue] = useState(enabled ? 0 : target);
  const from = useRef(enabled ? 0 : target);
  useEffect(() => {
    if (!enabled || reducedMotion()) {
      from.current = target;
      setValue(target);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 450);
      const v = a + (target - a) * (1 - (1 - k) ** 3);
      from.current = v;
      setValue(k < 1 ? v : target);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, enabled]);
  return value;
}

export function Row(props: { label: ReactNode; value: ReactNode; strong?: boolean; sub?: ReactNode }) {
  return (
    <div className={`row ${props.strong ? 'strong' : ''}`}>
      <span>
        {props.label}
        {props.sub && <small className="muted"> {props.sub}</small>}
      </span>
      <span>{props.value}</span>
    </div>
  );
}

export function MonthInput(props: { value: string | null | undefined; onChange: (v: string | null) => void }) {
  return (
    <input className="input" type="month" value={props.value ?? ''} onChange={(e) => props.onChange(e.target.value || null)} />
  );
}

/** true quando a página rolou além de `px`: o cabeçalho encolhe e ganha fundo desfocado. */
function useScrolled(px = 12): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const f = () => setOn(window.scrollY > px);
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, [px]);
  return on;
}

export function Page(props: { title: string; children: ReactNode; back?: boolean | string; actions?: ReactNode; className?: string }) {
  const href = typeof props.back === 'string' ? props.back : '#/mais';
  const scrolled = useScrolled();
  return (
    <main className={`page ${props.className ?? ''}`}>
      <header className={`page-head ${scrolled ? 'scrolled' : ''}`}>
        {props.back && (
          <a className="back" href={href} aria-label="Voltar">
            <Icon name="chevronLeft" size={26} />
          </a>
        )}
        <h1>{props.title}</h1>
        {props.actions && <div className="head-actions">{props.actions}</div>}
      </header>
      {props.children}
    </main>
  );
}

/** Barra de progresso; muda de cor perto (≥ `near`, padrão 85%) e acima do limite. */
export function Progress({ ratio, label, near = 0.85 }: { ratio: number; label: string; near?: number }) {
  const state = ratio > 1 ? 'over' : ratio >= near ? 'near' : 'ok';
  return (
    <div className={`progress ${state}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)}>
      <span style={{ width: `${Math.min(1, ratio) * 100}%` }} />
    </div>
  );
}

let toastTimer: number | undefined;
/** Aviso curto no rodapé. Com `undo`, mostra o botão "Desfazer" por mais tempo. */
export function toast(msg: string, undo?: () => void, kind: 'ok' | 'info' = undo ? 'ok' : 'info') {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  const ico = document.createElement('span');
  ico.className = `toast-ico ${kind}`;
  ico.textContent = kind === 'ok' ? '✓' : 'i';
  ico.setAttribute('aria-hidden', 'true');
  const txt = document.createElement('span');
  txt.className = 'toast-msg';
  txt.textContent = msg;
  el.replaceChildren(ico, txt);
  if (undo) {
    const b = document.createElement('button');
    b.textContent = 'Desfazer';
    b.onclick = () => {
      undo();
      el!.classList.remove('show');
    };
    el.appendChild(b);
  }
  el.className = '';
  void el.offsetWidth; // reinicia a animação se outro aviso já estava aberto
  el.className = 'show';
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el!.classList.remove('show'), undo ? 5000 : 2500);
}

export function Skeleton() {
  return (
    <main className="page" aria-busy="true" aria-label="Carregando">
      <div className="sk sk-title" />
      <div className="sk sk-hero" />
      <div className="sk sk-row" />
      <div className="sk sk-card" />
      <div className="sk sk-card" />
    </main>
  );
}

/**
 * Card recolhível: o cabeçalho mostra o resumo; tocar abre o conteúdo com altura animada
 * (grid-template-rows 0fr → 1fr, sem medir altura em JS).
 */
export function Fold(props: { head: ReactNode; children: ReactNode; defaultOpen?: boolean; label: string }) {
  const [open, setOpen] = useState(!!props.defaultOpen);
  return (
    <section className={`card fold ${open ? 'open' : ''}`}>
      <button className="fold-head" aria-expanded={open} aria-label={`${open ? 'Recolher' : 'Editar'} ${props.label}`} onClick={() => setOpen(!open)}>
        {props.head}
        <span className="fold-chev"><Icon name="chevronRight" size={18} /></span>
      </button>
      <div className="fold-body" inert={!open}>
        <div>{props.children}</div>
      </div>
    </section>
  );
}
