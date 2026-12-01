import { useState } from 'react';
import { monthAgenda, monthGrid, undatedFixed, type AgendaItem } from '../../core/calendar';
import { sum } from '../../core/money';
import { addMonths, monthLong, todayKey } from '../../core/months';
import { Card, Page, useBRL, useData } from '../components';
import { Icon, type IconName } from '../icons';
import { payInstallment } from './AlertList';

const WEEK = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const ICON: Record<AgendaItem['kind'], IconName> = { fixed: 'wallet', installment: 'card', recurring: 'repeat' };
const KIND: Record<AgendaItem['kind'], string> = { fixed: 'Custo fixo', installment: 'Parcela', recurring: 'Recorrente' };

/** Calendário do mês com os vencimentos de custos fixos, parcelas e gastos recorrentes. */
export function Calendar({ month: initial }: { month: string }) {
  const data = useData();
  const fmt = useBRL();
  const today = todayKey();
  const [month, setMonth] = useState(initial);
  const [sel, setSel] = useState<string | null>(today.startsWith(initial) ? today : null);
  const items = monthAgenda(data, month, today);
  const byDay = new Map<string, AgendaItem[]>();
  for (const it of items) byDay.set(it.date, [...(byDay.get(it.date) ?? []), it]);
  const shown = sel ? items.filter((i) => i.date === sel) : items;
  const undated = undatedFixed(data, month);

  return (
    <Page title="Calendário" back="#/">
      <div className="month-nav">
        <button className="icon" onClick={() => { setMonth(addMonths(month, -1)); setSel(null); }} aria-label="Mês anterior"><Icon name="chevronLeft" /></button>
        <strong>{monthLong(month)}</strong>
        <button className="icon" onClick={() => { setMonth(addMonths(month, 1)); setSel(null); }} aria-label="Próximo mês"><Icon name="chevronRight" /></button>
      </div>

      <Card className="cal-card">
        <div className="cal" role="grid" aria-label={`Vencimentos de ${monthLong(month)}`}>
          {WEEK.map((w, i) => <span key={i} className="cal-wd" aria-hidden>{w}</span>)}
          {monthGrid(month).flat().map((d, i) => {
            if (!d) return <span key={i} className="cal-day empty" />;
            const its = byDay.get(d) ?? [];
            const late = its.some((x) => x.overdue);
            const open = its.filter((x) => !x.done);
            return (
              <button
                key={d}
                className={`cal-day ${d === today ? 'today' : ''} ${d === sel ? 'on' : ''} ${late ? 'late' : ''}`}
                onClick={() => setSel(d === sel ? null : d)}
                aria-label={`Dia ${Number(d.slice(8))}${its.length ? `, ${its.length} vencimento(s)` : ''}`}
              >
                <span>{Number(d.slice(8))}</span>
                {its.length > 0 && (
                  <i className="cal-dots">
                    {its.slice(0, 3).map((x, k) => <b key={k} className={`dot ${x.kind} ${x.done ? 'done' : ''}`} />)}
                  </i>
                )}
                {open.length > 0 && <small className="cal-sum num">{fmt(sum(open.map((x) => x.amount))).replace('R$', '').replace(/,\d\d$/, '').trim()}</small>}
              </button>
            );
          })}
        </div>
        <div className="legend inline-legend cal-legend">
          <span><i className="dot fixed" /> Fixo</span>
          <span><i className="dot installment" /> Parcela</span>
          <span><i className="dot recurring" /> Recorrente</span>
        </div>
      </Card>

      <Card
        title={sel ? `Dia ${sel.split('-').reverse().slice(0, 2).join('/')}` : 'Todos os vencimentos'}
        actions={<span className="muted small">{fmt(sum(shown.map((x) => x.amount)))}</span>}
      >
        {shown.length === 0 ? (
          <p className="muted small">Nada vence {sel ? 'neste dia' : 'neste mês'}.</p>
        ) : (
          <ul className="tx">
            {shown.map((it) => (
              <li key={`${it.kind}-${it.refId}-${it.date}`} className={it.overdue ? 'overdue' : ''}>
                <span className="avatar"><Icon name={ICON[it.kind]} size={18} /></span>
                <div className="grow">
                  <b>{it.name}</b>
                  <small className={it.overdue ? 'neg' : 'muted'}>
                    {KIND[it.kind]} · {it.date.split('-').reverse().slice(0, 2).join('/')}
                    {it.done ? (it.kind === 'installment' ? ' · paga' : ' · lançado') : it.overdue ? ' · vencida' : ''}
                  </small>
                </div>
                <span className={`num ${it.done ? 'muted' : ''}`}>{fmt(it.amount)}</span>
                {it.kind === 'installment' && !it.done && (
                  <button className="btn small" onClick={() => payInstallment(data, it.refId, it.index!)}>Pagar</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {undated.length > 0 && (
        <p className="muted small center">
          Sem dia de vencimento: {undated.map((c) => c.name).join(', ')}. Defina em <a href="#/fixos">Custos fixos</a>.
        </p>
      )}
    </Page>
  );
}
