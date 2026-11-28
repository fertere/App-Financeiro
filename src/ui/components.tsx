import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AppData } from '../core/types';
import { formatBRL } from '../core/money';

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

export function Money({ v, signed }: { v: number; signed?: boolean }) {
  const cls = signed ? (v < 0 ? 'neg' : 'pos') : '';
  return <span className={`num ${cls}`}>{formatBRL(v)}</span>;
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

export function Page(props: { title: string; children: ReactNode; back?: boolean }) {
  return (
    <main className="page">
      <header className="page-head">
        {props.back && (
          <a className="back" href="#/mais" aria-label="Voltar">
            ‹
          </a>
        )}
        <h1>{props.title}</h1>
      </header>
      {props.children}
    </main>
  );
}

let toastTimer: number | undefined;
export function toast(msg: string) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = 'show';
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el!.classList.remove('show'), 2500);
}
