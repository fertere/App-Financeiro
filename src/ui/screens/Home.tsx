import { evaluateAlerts } from '../../core/alerts';
import { monthLong, monthOf, todayKey } from '../../core/months';
import { activeScenario, lastSavedBalance, projectMonth } from '../../core/projection';
import { Card, Money, Page, Row, useData } from '../components';
import { ShareButton } from './Share';

export function Home() {
  const data = useData();
  const today = todayKey();
  const month = monthOf(today);
  const sc = activeScenario(data);
  const p = projectMonth(data, sc, month);
  const saved = lastSavedBalance(data);
  const alerts = evaluateAlerts(data, today);
  const closed = data.closings.some((c) => c.month === month);

  return (
    <Page title="Início">
      <Card className="hero">
        <div className="muted">Sobra prevista em {monthLong(month)}</div>
        <div className={`big ${p.totals.surplus < 0 ? 'neg' : 'pos'}`}>
          <Money v={p.totals.surplus} />
        </div>
        <div className="muted small">Cenário: {sc.name}</div>
        <Row label="Entradas" value={<Money v={p.totals.income} />} />
        <Row label="Custos fixos (minha parte)" value={<Money v={-p.totals.fixed} />} />
        <Row label="Parcelas de dívida" value={<Money v={-p.totals.debts} />} />
        <Row label="Variáveis (orçado)" value={<Money v={-p.totals.variable} />} />
      </Card>

      <Card>
        <Row
          label="Saldo guardado"
          sub={saved.month ? `(fechamento ${saved.month.split('-').reverse().join('/')})` : '(inicial)'}
          value={<Money v={saved.value} />}
          strong
        />
      </Card>

      <a className="btn primary block" href={`#/mes/${month}`}>
        {closed ? 'Rever fechamento do mês' : 'Fechar mês'}
      </a>

      <Card title={`Alertas (${alerts.length})`}>
        {alerts.length === 0 && <p className="muted">Nenhum alerta ativo.</p>}
        <ul className="alerts">
          {alerts.map((a) => (
            <li key={a.key} className={`alert ${a.severity}`}>
              <strong>{a.title}</strong>
              <span>{a.message}</span>
            </li>
          ))}
        </ul>
      </Card>

      <ShareButton />
    </Page>
  );
}
