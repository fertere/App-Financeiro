import { addMonths, monthLong, monthOf, todayKey } from '../../core/months';
import { netWorthChange } from '../../core/netWorth';
import { activeScenario, projectMonth } from '../../core/projection';
import { categoryComparison, monthSummary } from '../../core/summary';
import { Card, Page, Row, useBRL, useData } from '../components';
import { Icon, type IconName } from '../icons';

const ICON: Record<string, IconName> = { categoryUp: 'arrowOut', categoryDown: 'arrowIn', newCategory: 'info', topCategory: 'chart', surplusVsPlan: 'calendarCheck' };

/** Resumo do mês com destaques: onde gastou mais ou menos que o normal, e a sobra contra o previsto. */
export function Summary({ month }: { month: string }) {
  const data = useData();
  const fmt = useBRL();
  const s = monthSummary(data, month);
  const cmp = categoryComparison(data, month);
  const nw = netWorthChange(data, month);
  const closing = data.closings.find((c) => c.month === month);
  const incomes = projectMonth(data, activeScenario(data), month).incomes;
  const isCurrent = month === monthOf(todayKey());
  const max = Math.max(1, ...cmp.map((c) => Math.max(c.now, c.avg)));

  return (
    <Page title="Resumo do mês" back="#/mes">
      <div className="month-nav">
        <a className="icon" href={`#/resumo/${addMonths(month, -1)}`} aria-label="Mês anterior"><Icon name="chevronLeft" /></a>
        <strong>{monthLong(month)}</strong>
        <a className="icon" href={`#/resumo/${addMonths(month, 1)}`} aria-label="Próximo mês"><Icon name="chevronRight" /></a>
      </div>

      <section className={`hero compact ${s.surplus < 0 ? 'negative' : ''}`}>
        <div className="hero-top">
          <span>{s.closed ? 'Sobra realizada' : isCurrent ? 'Sobra prevista (mês em andamento)' : 'Sobra prevista (mês não fechado)'}</span>
        </div>
        <div className="hero-big"><span className="num">{fmt(s.surplus)}</span></div>
        <div className="hero-stats">
          <div><div><small>Entrou</small><b className="num">{fmt(s.income)}</b></div></div>
          <div><div><small>Saiu</small><b className="num">{fmt(s.out)}</b></div></div>
        </div>
      </section>

      <Card title="Destaques">
        {s.highlights.length === 0 ? (
          <p className="muted small">Sem destaques: lance os gastos e feche o mês para comparar.</p>
        ) : (
          <ul className="tx">
            {s.highlights.map((h, i) => (
              <li key={i}>
                <span className={`avatar hl-${h.kind}`}><Icon name={ICON[h.kind]} size={18} /></span>
                <div className="grow"><span className="hl-text">{h.text}</span></div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {cmp.length > 0 && (
        <Card title="Por categoria × média de 3 meses">
          <ul className="cmp">
            {cmp.map((c) => (
              <li key={c.category}>
                <div className="budget-head">
                  <span>{c.category}</span>
                  <span className={`num small ${c.delta > 0 ? 'neg' : c.delta < 0 ? 'pos' : 'muted'}`}>
                    {c.delta === 0 ? '=' : `${c.delta > 0 ? '+' : '−'}${fmt(Math.abs(c.delta))}`}
                  </span>
                </div>
                <div className="cmp-bars">
                  <i className="now" style={{ width: `${(c.now / max) * 100}%` }} />
                  <i className="avg" style={{ width: `${(c.avg / max) * 100}%` }} />
                </div>
                <small className="muted">{fmt(c.now)} no mês · média {fmt(c.avg)}</small>
              </li>
            ))}
          </ul>
          <div className="legend inline-legend"><span><i style={{ background: 'var(--accent)' }} /> Mês</span><span><i style={{ background: 'var(--line-strong, #94a3b8)' }} /> Média</span></div>
        </Card>
      )}

      <Card title="Entradas">
        {closing?.incomeBySource && Object.keys(closing.incomeBySource).length ? (
          <>
            {Object.entries(closing.incomeBySource).filter(([, v]) => v).map(([k, v]) => (
              <Row key={k} label={k === 'extra' ? 'Outras entradas' : incomes.find((i) => i.key === k)?.label ?? k} value={<span className="num">{fmt(v)}</span>} />
            ))}
          </>
        ) : (
          incomes.map((i) => <Row key={i.key} label={i.label} sub="previsto" value={<span className="num">{fmt(i.amount)}</span>} />)
        )}
        <Row label="Patrimônio no mês" value={<span className={`num ${nw < 0 ? 'neg' : 'pos'}`}>{nw >= 0 ? '+' : '−'}{fmt(Math.abs(nw))}</span>} strong />
      </Card>

      <div className="grid2 tight">
        <a className="btn block" href={`#/mes/${month}`}>{s.closed ? 'Ver fechamento' : 'Fechar o mês'}</a>
        <a className="btn block" href={`#/gastos/${month}`}>Ver gastos</a>
      </div>
    </Page>
  );
}
