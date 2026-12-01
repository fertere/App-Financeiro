import { evaluateAlerts } from '../../core/alerts';
import { recentExpenses, savingsSeries, upcomingInstallments, variableProgress } from '../../core/insights';
import { monthLabel, monthLong, monthOf, todayKey } from '../../core/months';
import { activeScenario, lastSavedBalance, projectMonth } from '../../core/projection';
import { SavingsLine } from '../charts';
import { Card, Money, Page, Progress, useBRL, useData } from '../components';
import { Icon } from '../icons';
import { nextTheme, setPrefs, THEME_LABEL, usePrefs } from '../prefs';
import { openQuickAdd } from '../QuickAdd';
import { circularTransition } from '../fx';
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
          <button
            className="icon round"
            aria-label={`Tema: ${THEME_LABEL[prefs.theme]}. Trocar`}
            title={`Tema: ${THEME_LABEL[prefs.theme]}`}
            onClick={(e) => circularTransition(e.clientX, e.clientY, () => setPrefs({ theme: nextTheme(prefs.theme) }))}
          >
            <Icon name={prefs.theme === 'system' ? 'phone' : prefs.theme === 'light' ? 'sun' : 'moon'} />
          </button>
        </>
      }
    >
      <section className={`hero ${p.totals.surplus < 0 ? 'negative' : ''}`}>
        <div className="hero-top">
          <span>Sobra prevista em {monthLong(month)}</span>
          <span className="pill">{sc.name}</span>
        </div>
        <div className="hero-big">
          <Money v={p.totals.surplus} animate />
        </div>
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
        <div className="hero-split small">
          Fixos {fmt(p.totals.fixed)} · Dívidas {fmt(p.totals.debts)} · Variáveis {fmt(p.totals.variable)}
        </div>
        <div className="hero-month" aria-label={`Dia ${dd} de ${daysInMonth}`}>
          <span className="hero-month-bar"><i style={{ width: `${(dd / daysInMonth) * 100}%` }} /></span>
          <small>{daysLeft === 0 ? 'Último dia do mês' : `${daysLeft} ${daysLeft === 1 ? 'dia restante' : 'dias restantes'}`}</small>
        </div>
      </section>

      <nav className="shortcuts" aria-label="Atalhos">
        <button className="sc-1" onClick={openQuickAdd}>
          <span><Icon name="plus" /></span>Lançar gasto
        </button>
        <a className="sc-2" href={`#/mes/${month}`}>
          <span><Icon name="calendarCheck" /></span>
          {closed ? 'Rever mês' : 'Fechar mês'}
        </a>
        <button className="sc-3" onClick={share}>
          <span><Icon name="send" /></span>Enviar pro Claude
        </button>
        <a className="sc-4" href="#/ano">
          <span><Icon name="chart" /></span>Ver ano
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
                <div className="grow">
                  <b>{e.note || e.category}</b>
                  <small className="muted">{e.category} · {ddmm(e.date)}</small>
                </div>
                <span className="num">−{fmt(e.amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small empty-hint">Nenhum gasto lançado ainda. Toque no + para lançar.</p>
        )}
      </Card>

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
