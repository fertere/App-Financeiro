// Folha inferior de lançamento rápido, aberta pelo "+" da barra (ou por atalhos) em qualquer tela.
// Teclado próprio em centavos (1, 2, 3, 4 → R$ 12,34): sem teclado do sistema cobrindo a tela.
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { isBigPurchase, monthsOfSurplus } from '../core/alerts';
import { uid } from '../core/defaults';
import { categoriesByUse, quickPicks, type QuickPick } from '../core/insights';
import { formatBRL } from '../core/money';
import { monthOf, todayKey } from '../core/months';
import { allTags, parseTags } from '../core/search';
import { parseEntryText, parseSharedText } from '../core/textEntry';
import type { Expense, RecurringExpense } from '../core/types';
import { deleteExpense, deleteRecurring, putExpense, putRecurring } from '../db/actions';
import { toast, useBRL, useData } from './components';
import { Icon } from './icons';
import { reducedMotion } from './fx';
import { haptic } from './platform';

let open = false;
/** Lançamento sendo editado (null = lançamento novo). */
let editing: Expense | null = null;
/** Texto recebido de outro app ("Compartilhar → Finanças"), aplicado ao abrir a folha. */
let sharedText: string | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((l) => l());
export function openQuickAdd() {
  editing = null;
  sharedText = null;
  open = true;
  emit();
  void haptic();
}
/** Abre a folha já preenchida a partir de um texto compartilhado por outro app (o usuário confere e lança). */
export function openQuickAddWithText(text: string) {
  editing = null;
  sharedText = text;
  open = true;
  emit();
  void haptic();
}
/** Abre a mesma folha preenchida com um lançamento existente, para corrigir valor, categoria, data etc. */
export function editExpense(e: Expense) {
  editing = e;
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
  const [tags, setTags] = useState('');
  const [shared, setShared] = useState<null | { paidBy: 'me' | 'partner'; myPct: number }>(null);
  const [repeat, setRepeat] = useState(false);
  const [more, setMore] = useState(false);
  const [typed, setTyped] = useState('');
  const fmt = useBRL();
  const sheet = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; dy: number } | null>(null);

  const [edit, setEdit] = useState<Expense | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const e = editing;
    setEdit(e);
    setCents(e ? Math.round(e.amount * 100) : 0);
    setNote(e?.note ?? '');
    setDate(e?.date ?? todayKey());
    setDone(false);
    setTags(e?.tags?.join(' ') ?? '');
    setShared(e?.shared ? { paidBy: e.shared.paidBy, myPct: e.shared.myPct } : null);
    setRepeat(false);
    setMore(false);
    setTyped('');
    if (e) setCategory(e.category);
    if (!e && sharedText) {
      const p = parseSharedText(sharedText, todayKey(), data.settings.categories, data.settings.categoryRules);
      sharedText = null;
      setCents(p.amount ? Math.round(p.amount * 100) : 0);
      setNote(p.note);
      setDate(p.date);
      if (p.category) setTimeout(() => setCategory(p.category!), 0);
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeQuickAdd();
    window.addEventListener('keydown', onKey);
    document.body.classList.add('sheet-open');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('sheet-open');
    };
  }, [isOpen]);

  const amount = cents / 100;
  const picks = isOpen ? quickPicks(data, today, 6) : [];
  const cats = isOpen ? categoriesByUse(data, today) : data.settings.categories;
  const knownTags = isOpen ? allTags(data.expenses).slice(0, 8) : [];
  const partner = data.settings.partnerName.trim() || 'Outra pessoa';
  // Ao abrir um lançamento novo, começa na categoria mais usada.
  useEffect(() => {
    if (isOpen && !editing) setCategory(categoriesByUse(data, todayKey())[0] ?? 'Outros');
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  function usePick(p: QuickPick) {
    void haptic();
    setCents(Math.round(p.amount * 100));
    setCategory(p.category);
    setNote(p.note ?? '');
  }
  // Categoria escolhida (por atalho ou texto) fica visível na fileira de chips.
  useEffect(() => {
    if (isOpen) sheet.current?.querySelector('.scroll-chips:not(.picks) .chip.on')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [category, isOpen]);

  /** "uber 25 ontem": preenche valor, nota, categoria, data e tags enquanto digita. */
  function onTyped(t: string) {
    setTyped(t);
    const p = parseEntryText(t, todayKey(), data.settings.categories, data.settings.categoryRules);
    setCents(p.amount ? Math.round(p.amount * 100) : 0);
    setNote(p.note);
    if (p.category) setCategory(p.category);
    setDate(p.date);
    if (p.tags.length) setTags(p.tags.join(' '));
  }

  function toggleTag(t: string) {
    const cur = parseTags(tags);
    setTags((cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]).join(' '));
  }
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
    if (edit) return saveEdit(edit);
    const rec: RecurringExpense | null = repeat
      ? { id: uid(), amount, category, note: note.trim() || undefined, tags: parseTags(tags), day: Number(date.slice(8)), startMonth: monthOf(date), generatedThrough: monthOf(date) }
      : null;
    const e: Expense = {
      id: uid(),
      date,
      amount,
      category,
      note: note.trim() || undefined,
      tags: parseTags(tags),
      shared,
      recurringId: rec?.id ?? null,
      externalId: null,
    };
    await putExpense(e);
    if (rec) await putRecurring(rec);
    void haptic('success');
    setDone(true);
    await new Promise((r) => setTimeout(r, reducedMotion() ? 0 : 520));
    closeQuickAdd();
    const extra =
      preview === undefined ? '' : preview === null ? ' Sai direto do saldo guardado.' : ` Equivale a ${String(preview).replace('.', ',')} mês(es) de sobra.`;
    const rep = rec ? ' Repete todo dia ' + rec.day + '.' : '';
    toast(`Lançado: ${fmt(amount)} em ${category}.${rep}${extra}`, () => {
      void deleteExpense(e.id);
      if (rec) void deleteRecurring(rec.id);
    });
  }

  async function saveEdit(old: Expense) {
    const e: Expense = {
      ...old,
      date,
      amount,
      category,
      note: note.trim() || undefined,
      tags: parseTags(tags),
      // Mantém "acertado" se só mudou outra coisa; mudar quem pagou ou a parte reabre o acerto.
      shared: shared
        ? { ...shared, settled: old.shared && old.shared.paidBy === shared.paidBy && old.shared.myPct === shared.myPct ? old.shared.settled : false }
        : null,
    };
    await putExpense(e);
    void haptic('success');
    closeQuickAdd();
    toast(`Alterado: ${fmt(amount)} em ${category}.`, () => void putExpense(old));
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
      <section ref={sheet} className={`sheet ${done ? 'done' : ''}`} role="dialog" aria-modal="true" aria-label={edit ? 'Editar gasto' : 'Lançar gasto'}>
        <div className="sheet-success" aria-hidden={!done}>
          <span><Icon name="check" size={44} /></span>
          <b>Lançado!</b>
        </div>
        <div className="sheet-drag" {...dragHandlers}>
          <div className="grabber" />
        <header className="sheet-head">
          <h2>{edit ? 'Editar gasto' : 'Novo gasto'}</h2>
          <button className="icon" aria-label="Fechar" onClick={closeQuickAdd}>
            <Icon name="x" />
          </button>
        </header>
        </div>
        <div key={cents} className={`amount ${amount > 0 ? 'pop' : 'empty'}`} aria-live="polite">
          {formatBRL(amount)}
        </div>
        {!edit && <input
          className="input type-entry"
          placeholder="Ou escreva: uber 25 ontem"
          value={typed}
          onChange={(e) => onTyped(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && amount > 0 && void save()}
          aria-label="Lançar por texto"
          enterKeyHint="done"
        />}
        {!edit && picks.length > 0 && cents === 0 && !typed && (
          <div className="chips scroll-chips picks" aria-label="Recentes">
            {picks.map((p) => (
              <button key={`${p.category}${p.amount}${p.note}`} className="chip pick" onClick={() => usePick(p)}>
                <b>{fmt(p.amount)}</b> {p.note || p.category}
              </button>
            ))}
          </div>
        )}
        {preview !== undefined && (
          <p className="alert info compact">
            {preview === null ? 'Sobra média não positiva: sairia do saldo guardado.' : `Equivale a ${String(preview).replace('.', ',')} mês(es) de sobra prevista.`}
          </p>
        )}
        <div className="chips scroll-chips">
          {cats.map((c) => (
            <button key={c} className={`chip ${c === category ? 'on' : ''}`} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="inline">
          <input className="input" placeholder="Nota (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <input className="input narrow" type="date" value={date} onChange={(e) => setDate(e.target.value || today)} aria-label="Data" />
        </div>
        <div className="chips opts">
          <button className={`chip ${shared ? 'on' : ''}`} aria-pressed={!!shared} onClick={() => setShared(shared ? null : { paidBy: 'me', myPct: 50 })}>
            <Icon name="users" size={16} /> Dividido
          </button>
          {!edit && (
            <button className={`chip ${repeat ? 'on' : ''}`} aria-pressed={repeat} onClick={() => setRepeat(!repeat)}>
              <Icon name="repeat" size={16} /> Todo mês
            </button>
          )}
          <button className={`chip ${more || tags ? 'on' : ''}`} aria-pressed={more} onClick={() => setMore(!more)}>
            <Icon name="tag" size={16} /> Tags
          </button>
        </div>
        {shared && (
          <div className="opt-panel">
            <div className="segmented" role="radiogroup" aria-label="Quem pagou">
              {(['me', 'partner'] as const).map((w) => (
                <button key={w} role="radio" aria-checked={shared.paidBy === w} className={shared.paidBy === w ? 'on' : ''} onClick={() => setShared({ ...shared, paidBy: w })}>
                  {w === 'me' ? 'Eu paguei' : `${partner} pagou`}
                </button>
              ))}
            </div>
            <div className="chips">
              {[50, 40, 60, 0].map((pct) => (
                <button key={pct} className={`chip ${shared.myPct === pct ? 'on' : ''}`} onClick={() => setShared({ ...shared, myPct: pct })}>
                  {pct === 0 ? 'Tudo dela(e)' : `Minha parte ${pct}%`}
                </button>
              ))}
            </div>
            {amount > 0 && (
              <p className="muted small">
                Sua parte: {fmt((amount * shared.myPct) / 100)} ·{' '}
                {shared.paidBy === 'me' ? `${partner} te deve ${fmt(amount - (amount * shared.myPct) / 100)}` : `você deve ${fmt((amount * shared.myPct) / 100)}`}
              </p>
            )}
          </div>
        )}
        {repeat && <p className="muted small opt-panel">Lança sozinho todo dia {Number(date.slice(8))}, a partir do mês que vem. Para parar, vá em Gastos → Recorrentes.</p>}
        {(more || tags) && (
          <div className="opt-panel">
            <input className="input" placeholder="Tags: viagem casa…" value={tags} onChange={(e) => setTags(e.target.value)} aria-label="Tags" />
            {knownTags.length > 0 && (
              <div className="chips">
                {knownTags.map((t) => (
                  <button key={t} className={`chip small ${parseTags(tags).includes(t) ? 'on' : ''}`} onClick={() => toggleTag(t)}>#{t}</button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="keypad">
          {KEYS.map((k) => (
            <button key={k} onClick={() => press(k)} aria-label={k === 'del' ? 'Apagar dígito' : k}>
              {k === 'del' ? <Icon name="delete" /> : k}
            </button>
          ))}
        </div>
        <button className="btn primary block" disabled={amount <= 0} onClick={save}>
          {edit ? 'Salvar alteração' : 'Lançar'}
        </button>
      </section>
    </div>
  );
}
