import { useState, type ReactNode } from 'react';
import { categoryBreakdown } from '../../core/insights';
import { sum } from '../../core/money';
import { addMonths, monthLong } from '../../core/months';
import type { Expense } from '../../core/types';
import { deleteExpense, putExpense } from '../../db/actions';
import { Donut } from '../charts';
import { Card, Page, Row, Money, toast, useBRL, useData } from '../components';
import { Icon } from '../icons';
import { openQuickAdd } from '../QuickAdd';
import { useSwipeLeft } from '../fx';
import { haptic } from '../platform';

const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
function dayTitle(d: string) {
  const [y, m, dd] = d.split('-').map(Number);
  return `${WEEK[new Date(y, m - 1, dd).getDay()]}, ${String(dd).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

export function Expenses({ month: initial }: { month: string }) {
  const data = useData();
  const fmt = useBRL();
  const [month, setMonth] = useState(initial);

  const list = data.expenses.filter((e) => e.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
  const byDay = new Map<string, Expense[]>();
  for (const e of list) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const slices = categoryBreakdown(data, month);
  const total = sum(list.map((e) => e.amount));
  const over = data.settings.categories
    .map((c) => ({ c, v: sum(list.filter((e) => e.category === c).map((e) => e.amount)), b: data.settings.variableBudgets[c] ?? 0 }))
    .filter((x) => x.b > 0);

  async function remove(e: Expense) {
    void haptic();
    await deleteExpense(e.id);
    toast('Lançamento apagado.', () => void putExpense(e));
  }

  return (
    <Page title="Gastos variáveis" back="#/">
      <div className="month-nav">
        <button className="icon" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mês anterior"><Icon name="chevronLeft" /></button>
        <strong>{monthLong(month)}</strong>
        <button className="icon" onClick={() => setMonth(addMonths(month, 1))} aria-label="Próximo mês"><Icon name="chevronRight" /></button>
      </div>

      <button className="btn primary block with-icon" onClick={openQuickAdd}>
        <Icon name="plus" size={20} /> Lançar gasto
      </button>

      <Card title="Por categoria">
        {slices.length === 0 ? <p className="muted">Nada lançado neste mês.</p> : <Donut slices={slices} total={total} />}
      </Card>

      {over.length > 0 && (
        <Card title="Orçado por categoria">
          {over.map((x) => (
            <Row
              key={x.c}
              label={x.c}
              sub={`orçado ${fmt(x.b)}`}
              value={<span className={x.v > x.b ? 'neg' : ''}><Money v={x.v} /></span>}
            />
          ))}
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
                <SwipeItem key={e.id} onDelete={() => remove(e)}>
                  <span className="avatar">{e.category.slice(0, 1)}</span>
                  <div className="grow">
                    <b>{e.note || e.category}</b>
                    <small className="muted">{e.category}</small>
                  </div>
                  <span className="num">−{fmt(e.amount)}</span>
                  <button className="icon" aria-label="Apagar" onClick={() => remove(e)}>
                    <Icon name="trash" size={18} />
                  </button>
                </SwipeItem>
              ))}
            </ul>
          </Card>
        </section>
      ))}
      {list.length > 0 && <p className="muted small center swipe-hint">Dica: arraste um lançamento para a esquerda para apagar.</p>}
    </Page>
  );
}

/** Linha que apaga ao ser arrastada para a esquerda (o botão de lixeira continua como alternativa). */
function SwipeItem({ children, onDelete }: { children: ReactNode; onDelete: () => void }) {
  const swipe = useSwipeLeft(onDelete);
  return (
    <li className="swipe">
      <span className="swipe-bg" aria-hidden="true"><Icon name="trash" size={20} /></span>
      <div className="swipe-fg" {...swipe}>{children}</div>
    </li>
  );
}
