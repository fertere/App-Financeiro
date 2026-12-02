import { hoursOfWork, indicatorSeries, personalInflation, smallLeaks } from '../../core/metrics';
import { monthLabel, monthOf, todayKey } from '../../core/months';
import { SavingsLine } from '../charts';
import { Card, Page, Row, useBRL, useData } from '../components';

const pctTxt = (v: number | null) => (v === null ? '—' : `${(v * 100).toFixed(0)}%`);

/** Diagnóstico: para onde vai a renda, tendência de 12 meses, inflação pessoal e vazamentos. */
export function Indicators() {
  const data = useData();
  const fmt = useBRL();
  const month = monthOf(todayKey());
  const series = indicatorSeries(data, month);
  const cur = series[series.length - 1];
  const withRate = series.filter((s) => s.savingRate !== null);
  const avgRate = withRate.length ? withRate.reduce((a, s) => a + (s.savingRate ?? 0), 0) / withRate.length : null;
  const infl = personalInflation(data, month) ?? personalInflation(data, data.closings.map((c) => c.month).sort().at(-1) ?? month);
  const leaks = smallLeaks(data, month);
  const hours = hoursOfWork(leaks.total, cur.income);

  return (
    <Page title="Indicadores" back="#/mais">
      <Card title={`Para onde vai a renda · ${monthLabel(month)}`} actions={<span className="muted small">{cur.realized ? 'realizado' : 'previsto'}</span>}>
        <Row label="Renda no caixa" value={fmt(cur.income)} />
        <Row label="Custos fixos" value={pctTxt(cur.fixedPct)} />
        <Row label="Dívidas" value={pctTxt(cur.debtPct)} />
        <Row label="Gastos variáveis" value={pctTxt(cur.variablePct)} />
        <Row label="Sobra (taxa de poupança)" value={pctTxt(cur.savingRate)} strong />
        <p className="muted small">Uma referência comum de educação financeira é manter os fixos abaixo de 50% da renda e poupar pelo menos 10% a 20%. Use como guia, não como regra.</p>
      </Card>

      <Card title="Taxa de poupança, 12 meses">
        {withRate.length >= 2 ? (
          <SavingsLine
            points={series.filter((s) => s.savingRate !== null).map((s) => ({ month: s.month, value: Math.round((s.savingRate ?? 0) * 100), projected: !s.realized }))}
            format={(v) => `${v}%`}
            realLabel="Realizado"
            label="Taxa de poupança mês a mês"
          />
        ) : (
          <p className="muted small">Aparece quando houver renda em pelo menos dois meses.</p>
        )}
        {avgRate !== null && <p className="muted small">Média do período: {pctTxt(avgRate)}. Meses fechados usam o realizado; os outros, o previsto.</p>}
      </Card>

      <Card title="Inflação pessoal dos fixos">
        {infl ? (
          <>
            <Row label="Os mesmos custos fixos, 12 meses atrás" value={fmt(infl.before)} />
            <Row label="Hoje" value={fmt(infl.now)} />
            <p className={`small ${infl.change > 0 ? 'neg' : 'pos'}`}>{infl.change >= 0 ? 'Subiram' : 'Caíram'} {Math.abs(infl.change * 100).toFixed(1)}% em 12 meses.</p>
          </>
        ) : (
          <p className="muted small">Precisa de dois fechamentos com 12 meses de diferença. Continue fechando os meses.</p>
        )}
      </Card>

      <Card title="Vazamentos: gastos pequenos que se repetem">
        {leaks.items.length ? (
          <>
            <p>
              <b className="num">{fmt(leaks.total)}</b> por mês em itens abaixo de R$ 30
              {hours !== null && <span className="muted"> · ~{String(hours).replace('.', ',')} h do seu trabalho</span>}
            </p>
            <ul className="tx">
              {leaks.items.slice(0, 6).map((l) => (
                <li key={l.label}>
                  <div className="grow">
                    <b>{l.label}</b>
                    <small className="muted">{l.count} vezes nos últimos 3 meses</small>
                  </div>
                  <span className="num">{fmt(l.monthly)}/mês</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="muted small">Nenhum gasto pequeno repetido nos últimos 3 meses.</p>
        )}
      </Card>
    </Page>
  );
}
