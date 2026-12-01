import { useState } from 'react';
import { monthLabel, monthOf, monthsOfYear, todayKey } from '../../core/months';
import { projectSavings, projectYear } from '../../core/projection';
import { saveSettings } from '../../db/actions';
import { Bars, Donut, SavingsLine } from '../charts';
import { yearCategoryTotals, yearSeries } from '../../core/insights';
import { sum } from '../../core/money';
import { Card, Page, useBRL, useData } from '../components';
import { Icon } from '../icons';
import { usePrefs } from '../prefs';


export function Year() {
  const data = useData();
  const { hideValues } = usePrefs();
  const fmt = useBRL();
  const short = (v: number) => (hideValues ? '•••' : v.toLocaleString('pt-BR', { maximumFractionDigits: 0 }));
  const thisYear = Number(monthOf(todayKey()).slice(0, 4));
  const [year, setYear] = useState(Number(monthOf(todayKey()).slice(5)) >= 11 ? thisYear + 1 : thisYear);
  const [aId, setA] = useState(data.settings.activeScenarioId);
  const [bId, setB] = useState(data.scenarios.find((s) => s.id !== data.settings.activeScenarioId)?.id ?? aId);
  const A = data.scenarios.find((s) => s.id === aId) ?? data.scenarios[0];
  const B = data.scenarios.find((s) => s.id === bId) ?? A;
  const ya = projectYear(data, A, year);
  const yb = projectYear(data, B, year);
  const months = monthsOfYear(year);
  const savA = projectSavings(data, A, months);
  const savB = projectSavings(data, B, months);
  const closed = new Set(data.closings.map((c) => c.month));
  const series = yearSeries(data, year);
  const anyClosed = series.some((p) => p.realized !== null);
  const catYear = yearCategoryTotals(data, year);

  return (
    <Page title="Ano">
      <div className="month-nav">
        <button className="icon" onClick={() => setYear(year - 1)} aria-label="Ano anterior"><Icon name="chevronLeft" /></button>
        <strong>{year}</strong>
        <button className="icon" onClick={() => setYear(year + 1)} aria-label="Próximo ano"><Icon name="chevronRight" /></button>
      </div>

      <div className="grid2">
        {[
          { y: ya, sel: aId, set: setA, sav: savA },
          { y: yb, sel: bId, set: setB, sav: savB },
        ].map((col, i) => (
          <Card key={i} className="scenario">
            <select className="input" value={col.sel} onChange={(e) => col.set(e.target.value)} aria-label={`Cenário ${i + 1}`}>
              {data.scenarios.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <div className="kv"><span>Entra</span><b className="num">{fmt(col.y.totals.income)}</b></div>
            <div className="kv"><span>Sai</span><b className="num">{fmt(col.y.totals.out)}</b></div>
            <div className="kv"><span>Sobra</span><b className={`num ${col.y.totals.surplus < 0 ? 'neg' : 'pos'}`}>{fmt(col.y.totals.surplus)}</b></div>
            <div className="kv"><span>Saldo em dez</span><b className="num">{fmt(col.sav[months[11]])}</b></div>
            {col.sel === data.settings.activeScenarioId ? (
              <span className="tag">ativo</span>
            ) : (
              <button className="btn small" onClick={() => saveSettings({ ...data.settings, activeScenarioId: col.sel })}>Usar como ativo</button>
            )}
          </Card>
        ))}
      </div>

      <Card title="Sobra mês a mês">
        <Bars
          names={[A.name, B.id !== A.id ? B.name : undefined]}
          data={ya.months.map((m, i) => ({ label: monthLabel(m.month).slice(0, 3), a: m.totals.surplus, b: B.id !== A.id ? yb.months[i].totals.surplus : undefined }))}
        />
      </Card>

      <Card title="Saldo guardado mês a mês" actions={<span className="muted small">{data.scenarios.find((x) => x.id === data.settings.activeScenarioId)?.name}</span>}>
        <SavingsLine points={series.map((p) => ({ month: p.month, value: p.saved, projected: p.savedProjected }))} />
        <p className="muted small">Linha cheia: saldo informado nos fechamentos. Tracejada: projeção.</p>
      </Card>

      <Card title="Sobra realizada × prevista">
        {anyClosed ? (
          <Bars
            names={['Prevista', 'Realizada']}
            data={series.map((p) => ({ label: monthLabel(p.month).slice(0, 3), a: p.planned, b: p.realized ?? undefined }))}
          />
        ) : (
          <p className="muted small">Aparece quando você fechar o primeiro mês de {year}.</p>
        )}
        {anyClosed && (
          <p className="muted small">
            Nos meses fechados: previsto {fmt(sum(series.filter((p) => p.realized !== null).map((p) => p.planned)))}, realizado{' '}
            {fmt(sum(series.filter((p) => p.realized !== null).map((p) => p.realized!)))}.
          </p>
        )}
      </Card>

      <Card title={`Gasto variável em ${year} por categoria`}>
        {catYear.length ? <Donut slices={catYear} total={sum(catYear.map((c) => c.value))} /> : <p className="muted small">Nenhum gasto lançado em {year}.</p>}
      </Card>

      <Card title="Mês a mês">
        <div className="scroll-x">
          <table className="table compact">
            <thead>
              <tr>
                <th>Mês</th>
                <th>Entra</th>
                <th>Sai</th>
                <th>Sobra 1</th>
                <th>Sobra 2</th>
                <th>Saldo 1</th>
              </tr>
            </thead>
            <tbody>
              {ya.months.map((m, i) => (
                <tr key={m.month}>
                  <td>
                    <a href={`#/mes/${m.month}`}>{monthLabel(m.month)}</a>
                    {closed.has(m.month) && <span className="closed-mark" title="Mês fechado"> ✓</span>}
                  </td>
                  <td className="num">{short(m.totals.income)}</td>
                  <td className="num">{short(m.totals.out)}</td>
                  <td className={`num ${m.totals.surplus < 0 ? 'neg' : ''}`}>{short(m.totals.surplus)}</td>
                  <td className={`num ${yb.months[i].totals.surplus < 0 ? 'neg' : ''}`}>{short(yb.months[i].totals.surplus)}</td>
                  <td className="num muted">{short(savA[m.month])}</td>
                </tr>
              ))}
              <tr className="strong">
                <td>Total</td>
                <td className="num">{short(ya.totals.income)}</td>
                <td className="num">{short(ya.totals.out)}</td>
                <td className="num">{short(ya.totals.surplus)}</td>
                <td className="num">{short(yb.totals.surplus)}</td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="muted small">
          Entra/Sai do cenário 1. Saldo projetado parte do último saldo informado, rende {(data.settings.referenceYieldMonthly * 100).toLocaleString('pt-BR')}% a.m. (referência editável) e soma a sobra prevista; meses fechados (✓) usam o saldo informado.
        </p>
      </Card>
    </Page>
  );
}
