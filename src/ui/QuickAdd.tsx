// Folha inferior de lançamento rápido, aberta pelo "+" da barra (ou por atalhos) em qualquer tela.
// Teclado próprio em centavos (1, 2, 3, 4 → R$ 12,34): sem teclado do sistema cobrindo a tela.
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { isBigPurchase, monthsOfSurplus } from '../core/alerts';
import { uid } from '../core/defaults';
import { formatBRL } from '../core/money';
import { monthOf, todayKey } from '../core/months';
import { deleteExpense, putExpense } from '../db/actions';
import { toast, useData } from './components';
import { Icon } from './icons';
import { reducedMotion } from './fx';
import { haptic } from './platform';

let open = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((l) => l());
export function openQuickAdd() {
  open = true;
  emit();
  void haptic();
}
export const isQuickAddOpen = () => open;
export function closeQuickAdd() {
  open = false;
  emit();
}
export const useQuickAddOpen = () =>
  useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => open,
  );

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'] as const;

export function QuickAddSheet() {
  const isOpen = useQuickAddOpen();
  const data = useData();
  const today = todayKey();
  const [cents, setCents] = useState(0);
  const [category, setCategory] = useState(data.settings.categories[0] ?? 'Outros');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today);
  const [done, setDone] = useState(false);
  const sheet = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; dy: number } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCents(0);
    setNote('');
    setDate(todayKey());
    setDone(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeQuickAdd();
    window.addEventListener('keydown', onKey);
    document.body.classList.add('sheet-open');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('sheet-open');
    };
  }, [isOpen]);

  const amount = cents / 100;
  const preview = amount > 0 && isBigPurchase(data, { amount }) ? monthsOfSurplus(data, amount, monthOf(date)) : undefined;

  function press(k: (typeof KEYS)[number]) {
    void haptic();
    if (k === 'del') return setCents((c) => Math.floor(c / 10));
    setCents((c) => {
      const next = Number(`${c}${k}`);
      return next > 99_999_999 ? c : next; // até R$ 999.999,99
    });
  }

  async function save() {
    if (amount <= 0) return toast('Informe o valor.');
    const e = { id: uid(), date, amount, category, note: note.trim() || undefined };
    await putExpense(e);
    void haptic('success');
    setDone(true);
    await new Promise((r) => setTimeout(r, reducedMotion() ? 0 : 520));
    closeQuickAdd();
    const extra =
      preview === undefined ? '' : preview === null ? ' Sai direto do saldo guardado.' : ` Equivale a ${String(preview).replace('.', ',')} mês(es) de sobra.`;
    toast(`Lançado: ${formatBRL(amount)} em ${category}.${extra}`, () => void deleteExpense(e.id));
  }

  // Arrastar o topo da folha para baixo fecha (passou de 110 px); menos que isso, ela volta.
  const dragHandlers = {
    onPointerDown(ev: PointerEvent<HTMLElement>) {
      if ((ev.target as Element).closest('button')) return;
      drag.current = { y: ev.clientY, dy: 0 };
      ev.currentTarget.setPointerCapture(ev.pointerId);
    },
    onPointerMove(ev: PointerEvent<HTMLElement>) {
      const d = drag.current;
      if (!d || !sheet.current) return;
      d.dy = Math.max(0, ev.clientY - d.y);
      sheet.current.style.transition = 'none';
      sheet.current.style.transform = `translateY(${d.dy}px)`;
    },
    onPointerUp() {
      const d = drag.current;
      drag.current = null;
      if (!d || !sheet.current) return;
      sheet.current.style.transition = '';
      sheet.current.style.transform = '';
      if (d.dy > 110) closeQuickAdd();
    },
  };

  return (
    <div className={`sheet-wrap ${isOpen ? 'open' : ''}`} aria-hidden={!isOpen}>
      <div className="scrim" onClick={closeQuickAdd} />
      <section ref={sheet} className={`sheet ${done ? 'done' : ''}`} role="dialog" aria-modal="true" aria-label="Lançar gasto">
        <div className="sheet-success" aria-hidden={!done}>
          <span><Icon name="check" size={44} /></span>
          <b>Lançado!</b>
        </div>
        <div className="sheet-drag" {...dragHandlers}>
          <div className="grabber" />
        <header className="sheet-head">
          <h2>Novo gasto</h2>
          <button className="icon" aria-label="Fechar" onClick={closeQuickAdd}>
            <Icon name="x" />
          </button>
        </header>
        </div>
        <div key={cents} className={`amount ${amount > 0 ? 'pop' : 'empty'}`} aria-live="polite">
          {formatBRL(amount)}
        </div>
        {preview !== undefined && (
          <p className="alert info compact">
            {preview === null ? 'Sobra média não positiva: sairia do saldo guardado.' : `Equivale a ${String(preview).replace('.', ',')} mês(es) de sobra prevista.`}
          </p>
        )}
        <div className="chips scroll-chips">
          {data.settings.categories.map((c) => (
            <button key={c} className={`chip ${c === category ? 'on' : ''}`} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="inline">
          <input className="input" placeholder="Nota (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <input className="input narrow" type="date" value={date} onChange={(e) => setDate(e.target.value || today)} aria-label="Data" />
        </div>
        <div className="keypad">
          {KEYS.map((k) => (
            <button key={k} onClick={() => press(k)} aria-label={k === 'del' ? 'Apagar dígito' : k}>
              {k === 'del' ? <Icon name="delete" /> : k}
            </button>
          ))}
        </div>
        <button className="btn primary block" disabled={amount <= 0} onClick={save}>
          Lançar
        </button>
      </section>
    </div>
  );
}
