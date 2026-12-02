import { useState, type ReactNode } from 'react';
import { categoryBudgets } from '../../core/budget';
import { categoryBreakdown } from '../../core/insights';
import { sum } from '../../core/money';
import { addMonths, monthLong, monthOf, todayKey } from '../../core/months';
import { recurringMonthlyTotal } from '../../core/recurring';
import { allTags, expensesToCsv, filterExpenses, isEmptyFilter, recategorize, type ExpenseFilter } from '../../core/search';
import { myShare } from '../../core/shared';
import { detectSubscriptions, hintToRecurring } from '../../core/subscriptions';
import { uid } from '../../core/defaults';
import { setPrefs, usePrefs } from '../prefs';
import type { Expense } from '../../core/types';
import { deleteExpense, deleteRecurring, putExpense, putExpenses, putRecurring } from '../../db/actions';
import { Donut } from '../charts';
import { Card, MoneyInput, Page, Progress, toast, useBRL, useData } from '../components';
import { Icon } from '../icons';
import { editExpense, openQuickAdd } from '../QuickAdd';
import { useSwipeLeft } from '../fx';
import { deliverFile, haptic } from '../platform';

const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
function dayTitle(d: string) {
  const [y, m, dd] = d.split('-').map(Number);
  return `${WEEK[new Date(y, m - 1, dd).getDay()]}, ${String(dd).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

export function Expenses({ month: initial }: { month: string }) {
  const data = useData();
  const fmt = useBRL();
  const [month, setMonth] = useState(initial);
  const [f, setF] = useState<ExpenseFilter>({});
  const [showFilters, setShowFilters] = useState(false);
  /** Seleção para editar em lote (null = modo normal). */
  const [sel, setSel] = useState<Set<string> | null>(null);
  const searching = !isEmptyFilter(f);
  const patch = (p: Partial<ExpenseFilter>) => setF({ ...f, ...p });
  const toggleIn = (k: 'categories' | 'tags', v: string) => {
    const cur = f[k] ?? [];
    patch({ [k]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] });
  };

  // Com busca/filtro ativo, procura em todos os meses; sem, mostra o mês escolhido.
  const list = searching ? filterExpenses(data.expenses, f) : filterExpenses(data.expenses, { from: `${month}-01`, to: `${month}-31` });
  const byDay = new Map<string, Expense[]>();
  for (const e of list) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const slices = categoryBreakdown(data, month);
  const total = sum(list.map(myShare));
  const near = data.settings.alerts['budget-near']?.threshold ?? 0.8;
  const budgets = categoryBudgets(data, month, near);
  const tags = allTags(data.expenses);
  const recurring = data.recurringExpenses;
  const prefs = usePrefs();
  const hints = detectSubscriptions(data.expenses, data.recurringExpenses, todayKey(), prefs.dismissedSubs);
  const cats = [...new Set([...data.settings.categories, ...data.expenses.map((e) => e.category)])];

  function toggleSel(id: string) {
    if (!sel) return;
    const next = new Set(sel);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSel(next);
  }

  async function bulkCategory(category: string) {
    if (!sel) return;
    const changed = recategorize(data.expenses, sel, category);
    const before = data.expenses.filter((e) => changed.some((c) => c.id === e.id));
    await putExpenses(changed);
    setSel(null);
    toast(`${changed.length} ${changed.length === 1 ? 'lançamento movido' : 'lançamentos movidos'} para ${category}.`, () => void putExpenses(before));
  }

  async function bulkDelete() {
    if (!sel) return;
    const gone = data.expenses.filter((e) => sel.has(e.id));
    await Promise.all(gone.map((e) => deleteExpense(e.id)));
    setSel(null);
    toast(`${gone.length} ${gone.length === 1 ? 'lançamento apagado' : 'lançamentos apagados'}.`, () => void putExpenses(gone));
  }

  async function exportCsv() {
    const name = searching ? `financas-gastos-busca-${todayKey()}.csv` : `financas-gastos-${month}.csv`;
    try {
      await deliverFile(name, '\ufeff' + expensesToCsv(list, myShare), 'text/csv', 'Gastos do Finanças');
    } catch (e) {
      toast((e as Error).message);
    }
  }

  async function remove(e: Expense) {
    void haptic();
    await deleteExpense(e.id);
    toast('Lançamento apagado.', () => void putExpense(e));
  }

  return (
    <Page title="Gastos variáveis" back="#/">
      <div className="search">
        <Icon name="search" size={18} />
        <input
          className="input"
          type="search"
          placeholder="Buscar por nota, categoria ou #tag"
          value={f.text ?? ''}
          onChange={(e) => patch({ text: e.target.value })}
          aria-label="Buscar lançamentos"
        />
        <button className={`icon ${showFilters || (searching && !f.text) ? 'on' : ''}`} aria-label="Filtros" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
          <Icon name="filter" size={18} />
        </button>
      </div>

      {showFilters && (
        <Card className="filters">
          <div className="field-label">Categorias</div>
          <div className="chips">
            {cats.map((c) => (
              <button key={c} className={`chip small ${f.categories?.includes(c) ? 'on' : ''}`} onClick={() => toggleIn('categories', c)}>{c}</button>
            ))}
          </div>
          {tags.length > 0 && (
            <>
              <div className="field-label">Tags</div>
              <div className="chips">
                {tags.map((t) => (
                  <button key={t} className={`chip small ${f.tags?.includes(t) ? 'on' : ''}`} onClick={() => toggleIn('tags', t)}>#{t}</button>
                ))}
              </div>
            </>
          )}
          <div className="grid2">
            <label className="field"><span className="field-label">Valor de</span><MoneyInput value={f.min ?? null} placeholder="mín." onChange={(v) => patch({ min: v })} /></label>
            <label className="field"><span className="field-label">até</span><MoneyInput value={f.max ?? null} placeholder="máx." onChange={(v) => patch({ max: v })} /></label>
            <label className="field"><span className="field-label">De</span><input className="input" type="date" value={f.from ?? ''} onChange={(e) => patch({ from: e.target.value || null })} /></label>
            <label className="field"><span className="field-label">Até</span><input className="input" type="date" value={f.to ?? ''} onChange={(e) => patch({ to: e.target.value || null })} /></label>
          </div>
          <div className="chips">
            <button className={`chip small ${f.sharedOnly ? 'on' : ''}`} onClick={() => patch({ sharedOnly: !f.sharedOnly })}><Icon name="users" size={14} /> Só divididos</button>
            {searching && <button className="chip small" onClick={() => setF({})}>Limpar filtros</button>}
          </div>
        </Card>
      )}

      {searching ? (
        <div className="result-head">
          <span>{list.length} {list.length === 1 ? 'lançamento' : 'lançamentos'}</span>
          <b className="num">{fmt(total)}</b>
        </div>
      ) : (
        <>
          <div className="month-nav">
            <button className="icon" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mês anterior"><Icon name="chevronLeft" /></button>
            <strong>{monthLong(month)}</strong>
            <button className="icon" onClick={() => setMonth(addMonths(month, 1))} aria-label="Próximo mês"><Icon name="chevronRight" /></button>
          </div>

          <div className="grid2 tight">
            <button className="btn primary block with-icon" onClick={openQuickAdd}>
              <Icon name="plus" size={20} /> Lançar gasto
            </button>
            <a className="btn block with-icon" href="#/importar">
              <Icon name="receipt" size={20} /> Importar extrato
            </a>
          </div>

          {hints.length > 0 && (
            <Card title="Parece assinatura">
              <ul className="tx">
                {hints.map((h) => (
                  <li key={h.key}>
                    <span className="avatar"><Icon name="repeat" size={18} /></span>
                    <div className="grow">
                      <b>{h.note}</b>
                      <small className="muted">{fmt(h.amount)} · {h.months.length} meses seguidos · dia {h.day}</small>
                    </div>
                    <button
                      className="btn small"
                      onClick={async () => {
                        await putRecurring(hintToRecurring(h, uid(), todayKey()));
                        toast(`${h.note} agora é recorrente (lança sozinho todo dia ${h.day}).`);
                      }}
                    >
                      Recorrente
                    </button>
                    <button className="icon" aria-label="Dispensar" onClick={() => setPrefs({ dismissedSubs: [...prefs.dismissedSubs, h.key] })}>
                      <Icon name="x" size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {budgets.length > 0 && (
            <Card title="Orçamento por categoria" actions={<a className="link small" href="#/config">Editar</a>}>
              <ul className="budgets">
                {budgets.map((b) => (
                  <li key={b.category}>
                    <div className="budget-head">
                      <span>{b.category}</span>
                      <span className={`num small ${b.state === 'over' ? 'neg' : ''}`}>
                        {fmt(b.spent)} <span className="muted">de {fmt(b.budget)}</span>
                      </span>
                    </div>
                    <Progress ratio={b.ratio} near={near} label={`${b.category}: gasto em relação ao orçado`} />
                    <small className={b.state === 'ok' ? 'muted' : b.state === 'near' ? 'warn' : 'neg'}>
                      {b.left >= 0 ? `Restam ${fmt(b.left)}` : `Passou ${fmt(-b.left)}`} · {Math.round(b.ratio * 100)}%
                    </small>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="Por categoria">
            {slices.length === 0 ? <p className="muted">Nada lançado neste mês.</p> : <Donut slices={slices} total={total} />}
          </Card>

          {recurring.length > 0 && (
            <Card title="Recorrentes" actions={<span className="muted small">{fmt(recurringMonthlyTotal(recurring, monthOf(todayKey())))}/mês</span>}>
              <ul className="tx">
                {recurring.map((r) => (
                  <li key={r.id}>
                    <span className="avatar"><Icon name="repeat" size={18} /></span>
                    <div className="grow">
                      <b>{r.note || r.category}</b>
                      <small className="muted">{r.category} · todo dia {r.day}{r.endMonth ? ` até ${r.endMonth.split('-').reverse().join('/')}` : ''}</small>
                    </div>
                    <span className="num">{fmt(r.amount)}</span>
                    <button
                      className="icon"
                      aria-label={`Parar ${r.note || r.category}`}
                      onClick={async () => {
                        await deleteRecurring(r.id);
                        toast('Não vai mais lançar sozinho. Os lançamentos antigos ficam.', () => void putRecurring(r));
                      }}
                    >
                      <Icon name="x" size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      {list.length > 0 && (
        <div className="result-head">
          <span className="muted small">{sel ? `${sel.size} selecionado(s)` : 'Toque num lançamento para editar.'}</span>
          <span>
            {!sel && <button className="link small" onClick={() => void exportCsv()}>Exportar CSV</button>}{' '}
            <button className="link small" onClick={() => setSel(sel ? null : new Set())}>{sel ? 'Cancelar' : 'Selecionar'}</button>
          </span>
        </div>
      )}
      {sel && sel.size > 0 && (
        <Card className="bulk-bar" title="Mover selecionados para">
          <div className="chips">
            {cats.map((c) => (
              <button key={c} className="chip small" onClick={() => void bulkCategory(c)}>{c}</button>
            ))}
          </div>
          <button className="btn small danger-text with-icon" onClick={() => void bulkDelete()}>
            <Icon name="trash" size={16} /> Apagar {sel.size}
          </button>
        </Card>
      )}

      {[...byDay].map(([day, items]) => (
        <section key={day} className="day">
          <header className="day-head">
            <span>{dayTitle(day)}</span>
            <span className="num">{fmt(sum(items.map((e) => e.amount)))}</span>
          </header>
          <Card>
            <ul className="tx">
              {items.map((e) => (
                <SwipeItem key={e.id} onDelete={() => remove(e)} disabled={!!sel}>
                  {sel ? (
                    <input type="checkbox" className="sel-box" checked={sel.has(e.id)} onChange={() => toggleSel(e.id)} aria-label={`Selecionar ${e.note || e.category}`} />
                  ) : (
                    <span className="avatar">{e.category.slice(0, 1)}</span>
                  )}
                  <button className="grow tx-main" onClick={() => (sel ? toggleSel(e.id) : editExpense(e))} aria-label={`${sel ? 'Selecionar' : 'Editar'} ${e.note || e.category}, ${fmt(e.amount)}`}>
                    <b>{e.note || e.category}</b>
                    <small className="muted">
                      {e.category}
                      {e.recurringId && ' · recorrente'}
                      {e.shared && ` · dividido, sua parte ${fmt(myShare(e))}`}
                      {e.tags?.length ? ' · ' + e.tags.map((t) => '#' + t).join(' ') : ''}
                    </small>
                  </button>
                  <span className="num">−{fmt(e.amount)}</span>
                  {!sel && (
                    <button className="icon" aria-label="Apagar" onClick={() => remove(e)}>
                      <Icon name="trash" size={18} />
                    </button>
                  )}
                </SwipeItem>
              ))}
            </ul>
          </Card>
        </section>
      ))}
      {searching && list.length === 0 && <p className="muted center">Nada encontrado.</p>}
      {list.length > 0 && <p className="muted small center swipe-hint">Dica: arraste um lançamento para a esquerda para apagar.</p>}
    </Page>
  );
}

/** Linha que apaga ao ser arrastada para a esquerda (o botão de lixeira continua como alternativa). */
function SwipeItem({ children, onDelete, disabled }: { children: ReactNode; onDelete: () => void; disabled?: boolean }) {
  const swipe = useSwipeLeft(onDelete);
  return (
    <li className="swipe">
      <span className="swipe-bg" aria-hidden="true"><Icon name="trash" size={20} /></span>
      <div className="swipe-fg" {...(disabled ? {} : swipe)}>{children}</div>
    </li>
  );
}
