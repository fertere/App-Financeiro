import { editExpense } from '../QuickAdd';
import { evaluateAlerts } from '../../core/alerts';
import { dailyAllowance, recentExpenses, savingsSeries, upcomingInstallments, variableProgress } from '../../core/insights';
import { settlement } from '../../core/shared';
import { monthSummary } from '../../core/summary';
import { monthLabel, monthLong, monthOf, todayKey } from '../../core/months';
import { activeScenario, lastSavedBalance, projectMonth } from '../../core/projection';
import { SavingsLine } from '../charts';
import { Card, Money, Page, Progress, useBRL, useData } from '../components';
import { Icon } from '../icons';
import { setPrefs, usePrefs } from '../prefs';
import { AlertList, payInstallment } from './AlertList';
import { useShare } from './Share';

const ddmm = (d: string) => d.split('-').reverse().slice(0, 2).join('/');

export function Home() {
  const data = useData();
  const prefs = usePrefs();
  const fmt = useBRL();
  const share = useShare();
  const today = todayKey();
  const month = monthOf(today);
  const sc = activeScenario(data);
  const p = projectMonth(data, sc, month);
  const saved = lastSavedBalance(data);
  // Parcelas vencidas já aparecem (com botão de pagar) em "Próximos vencimentos".
  const alerts = evaluateAlerts(data, today).filter((a) => a.ruleId !== 'debt-overdue');
  const closed = data.closings.some((c) => c.month === month);
  const progress = variableProgress(data, month);
  const upcoming = upcomingInstallments(data, today);
  const recent = recentExpenses(data, 3);
  const series = savingsSeries(data, today);
  const first = data.profile.name.trim().split(/\s+/)[0];
  const [yy, mm, dd] = today.split('-').map(Number);
  const daysInMonth = new Date(yy, mm, 0).getDate();
  const daysLeft = daysInMonth - dd;
  const allow = dailyAllowance(data, today);
  const settle = settlement(data.expenses);
  const partner = data.settings.partnerName.trim() || 'Outra pessoa';
  const highlights = monthSummary(data, month).highlights.filter((h) => h.kind !== 'topCategory').slice(0, 2);
  const togglePrivacy = () => setPrefs({ hideValues: !prefs.hideValues });

  return (
    <Page
      title={first ? `Olá, ${first}` : 'Início'}
      className="home"
      actions={
        <>
          <button
            className="icon round"
            aria-label={prefs.hideValues ? 'Mostrar valores' : 'Esconder valores'}
            aria-pressed={prefs.hideValues}
            onClick={() => setPrefs({ hideValues: !prefs.hideValues })}
          >
            <Icon name={prefs.hideValues ? 'eyeOff' : 'eye'} />
          </button>
        </>
      }
    >
      <section className={`hero ${p.totals.surplus < 0 ? 'negative' : ''}`}>
        <div className="hero-top">
          <span>Sobra prevista em {monthLong(month)}</span>
          <span className="pill">{sc.name}</span>
        </div>
        <button className="hero-big" onClick={togglePrivacy} aria-label={prefs.hideValues ? 'Mostrar valores' : 'Esconder valores'} title="Toque para esconder/mostrar valores">
          <Money v={p.totals.surplus} animate />
        </button>
        <div className="hero-stats">
          <div>
            <span className="hero-ico in"><Icon name="arrowIn" size={16} /></span>
            <div>
              <small>Entradas</small>
              <b className="num">{fmt(p.totals.income)}</b>
            </div>
          </div>
          <div>
            <span className="hero-ico out"><Icon name="arrowOut" size={16} /></span>
            <div>
              <small>Saídas</small>
              <b className="num">{fmt(p.totals.out)}</b>
            </div>
          </div>
        </div>
        <div className="hero-allow">
          <Icon name="coins" size={16} />
          <span>
            Pode gastar hoje <b className="num">{fmt(allow.perDay)}</b>
            <small> {allow.basis === 'budget' ? `· ${fmt(allow.remaining)} no orçamento do mês` : '· sem orçamento: usar tudo zera a sobra'}</small>
          </span>
        </div>
        <div className="hero-month" aria-label={`Dia ${dd} de ${daysInMonth}`}>
          <span className="hero-month-bar"><i style={{ width: `${(dd / daysInMonth) * 100}%` }} /></span>
          <small>{daysLeft === 0 ? 'Último dia do mês' : `${daysLeft} ${daysLeft === 1 ? 'dia restante' : 'dias restantes'}`}</small>
        </div>
      </section>

      <nav className="shortcuts" aria-label="Atalhos">
        <a href={`#/mes/${month}`}>
          <span><Icon name="calendarCheck" /></span>
          {closed ? 'Rever mês' : 'Fechar mês'}
        </a>
        <button onClick={share}>
          <span><Icon name="send" /></span>Enviar pro Claude
        </button>
        <a href={`#/agenda/${month}`}>
          <span><Icon name="calendar" /></span>Calendário
        </a>
      </nav>

      <Card title="Gastos variáveis do mês" actions={<a className="link small" href="#/gastos">Ver todos</a>}>
        <div className="progress-head">
          <Money v={progress.spent} animate />
          <span className="muted small">
            {progress.budget > 0 ? `de ${fmt(progress.budget)} · ${Math.round(progress.ratio * 100)}%` : 'sem orçamento definido'}
          </span>
        </div>
        {progress.budget > 0 && <Progress ratio={progress.ratio} label="Gasto variável em relação ao orçado" />}
        {recent.length > 0 ? (
          <ul className="tx">
            {recent.map((e) => (
              <li key={e.id}>
                <span className="avatar">{e.category.slice(0, 1)}</span>
                <button className="grow tx-main" onClick={() => editExpense(e)} aria-label={`Editar ${e.note || e.category}`}>
                  <b>{e.note || e.category}</b>
                  <small className="muted">{e.category} · {ddmm(e.date)}</small>
                </button>
                <span className="num">−{fmt(e.amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small empty-hint">Nenhum gasto lançado ainda. Toque no + para lançar.</p>
        )}
      </Card>

      {highlights.length > 0 && (
        <Card title="Destaques do mês" actions={<a className="link small" href={`#/resumo/${month}`}>Resumo</a>}>
          <ul className="tx">
            {highlights.map((h, i) => (
              <li key={i}>
                <span className={`avatar hl-${h.kind}`}><Icon name={h.kind === 'categoryDown' ? 'arrowIn' : h.kind === 'categoryUp' ? 'arrowOut' : 'info'} size={18} /></span>
                <div className="grow"><span className="hl-text">{prefs.hideValues ? h.text.replace(/R\$\s?[\d.,]+/g, 'R$ ••••') : h.text}</span></div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {settle.open.length > 0 && (
        <a className="card settle-card" href="#/acerto">
          <span className="avatar"><Icon name="users" size={18} /></span>
          <span className="grow">
            <b>{settle.net === 0 ? 'Divididos em dia' : settle.net > 0 ? `${partner} te deve` : `Você deve a ${partner}`}</b>
            <small className="muted">{settle.open.length} gasto(s) dividido(s) em aberto</small>
          </span>
          <b className={`num ${settle.net < 0 ? 'neg' : 'pos'}`}>{fmt(Math.abs(settle.net))}</b>
          <Icon name="chevronRight" size={18} className="muted" />
        </a>
      )}

      <Card
        title="Saldo guardado"
        actions={<span className="muted small">{saved.month ? `fechamento ${monthLabel(saved.month)}` : 'inicial'}</span>}
      >
        <div className="saved-big">
          <Money v={saved.value} animate />
        </div>
        <SavingsLine points={series} />
      </Card>

      {upcoming.length > 0 && (
        <Card title="Próximos vencimentos">
          <ul className="tx">
            {upcoming.map((u) => (
              <li key={`${u.debtId}-${u.index}`} className={u.overdue ? 'overdue' : ''}>
                <span className="avatar"><Icon name="card" size={18} /></span>
                <div className="grow">
                  <b>{u.name} {u.index + 1}/{u.count}</b>
                  <small className={u.overdue ? 'neg' : 'muted'}>
                    {fmt(u.amount)} · {u.overdue ? 'venceu' : 'vence'} {ddmm(u.due)}
                  </small>
                </div>
                <button className="btn small" onClick={() => payInstallment(data, u.debtId, u.index)}>
                  Pagar
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title={alerts.length ? `Alertas (${alerts.length})` : 'Alertas'}>
        {alerts.length === 0 ? (
          <p className="muted small ok-line"><Icon name="check" size={18} /> Tudo em ordem por aqui.</p>
        ) : (
          <AlertList alerts={alerts} data={data} />
        )}
      </Card>
    </Page>
  );
}
