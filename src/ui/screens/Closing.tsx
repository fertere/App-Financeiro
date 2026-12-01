import { useEffect, useState } from 'react';
import { round2 } from '../../core/money';
import { addMonths, monthLong } from '../../core/months';
import { activeScenario, closingIncome, lastSavedBalance, projectMonth, realizeMonth } from '../../core/projection';
import type { Closing as C } from '../../core/types';
import { deleteClosing, putClosing, putDebt } from '../../db/actions';
import { categoryBreakdown } from '../../core/insights';
import { Donut } from '../charts';
import { Card, Field, MoneyInput, Page, toast, useBRL, useData } from '../components';
import { Icon } from '../icons';
import { haptic } from '../platform';

function Diff({ prev, real, inverse }: { prev: number; real: number; inverse?: boolean }) {
  const formatBRL = useBRL();
  const d = round2(real - prev);
  const bad = inverse ? d < 0 : d > 0;
  return <span className={`num small ${d === 0 ? 'muted' : bad ? 'neg' : 'pos'}`}>{d === 0 ? '=' : (d > 0 ? '+' : '') + formatBRL(d)}</span>;
}

export function Closing({ month }: { month: string }) {
  const data = useData();
  const formatBRL = useBRL();
  const sc = activeScenario(data);
  const existing = data.closings.find((c) => c.month === month);
  const p = projectMonth(data, sc, month);

  const blank = (): C => ({
    month,
    incomeRealized: p.totals.income,
    incomeBySource: Object.fromEntries(p.incomes.map((i) => [i.key, i.amount])),
    fixedRealized: Object.fromEntries(p.fixed.map((f) => [f.costId, f.budget])),
    savedBalance: lastSavedBalance(data, addMonths(month, -1)).value,
    note: '',
    closedAt: '',
  });
  const [draft, setDraft] = useState<C>(existing ?? blank());
  // Troca de mês: recarrega o rascunho.
  useEffect(() => setDraft(existing ?? blank()), [month, existing?.closedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const r = realizeMonth(data, sc, month, draft);
  const slices = categoryBreakdown(data, month);
  const set = (patch: Partial<C>) => setDraft({ ...draft, ...patch });
  const bySource = draft.incomeBySource && Object.keys(draft.incomeBySource).length > 0 ? draft.incomeBySource : null;
  const setSource = (key: string, v: number | null) => set({ incomeBySource: { ...bySource, [key]: v ?? 0 } });

  async function save() {
    await putClosing({ ...draft, incomeRealized: closingIncome(draft), closedAt: new Date().toISOString() });
    void haptic('success');
    toast(`Fechamento de ${monthLong(month)} salvo.`);
  }

  return (
    <Page title="Fechamento mensal">
      <div className="month-nav">
        <a className="icon" href={`#/mes/${addMonths(month, -1)}`} aria-label="Mês anterior"><Icon name="chevronLeft" /></a>
        <strong>{monthLong(month)}</strong>
        <a className="icon" href={`#/mes/${addMonths(month, 1)}`} aria-label="Próximo mês"><Icon name="chevronRight" /></a>
      </div>
      <div className="grid2 tight">
        <a className="btn block with-icon" href={`#/plano/${month}`}><Icon name="coins" size={18} /> Plano do mês</a>
        <a className="btn block with-icon" href={`#/resumo/${month}`}><Icon name="chart" size={18} /> Resumo</a>
      </div>
      {existing && <p className="muted small center">Fechado em {new Date(existing.closedAt).toLocaleDateString('pt-BR')}. Edite e salve de novo se precisar.</p>}

      <Card title="Entradas" actions={<span className="muted small">recebido por fonte</span>}>
        {bySource ? (
          <>
            {p.incomes.map((i) => (
              <div className="pr" key={i.key}>
                <span>
                  {i.label}
                  <small className="muted"> previsto {formatBRL(i.amount)}</small>
                </span>
                <MoneyInput value={bySource[i.key] ?? 0} onChange={(v) => setSource(i.key, v)} />
                <Diff prev={i.amount} real={bySource[i.key] ?? 0} inverse />
              </div>
            ))}
            <div className="pr">
              <span>
                Outras entradas
                <small className="muted"> freelas, reembolsos, vendas…</small>
              </span>
              <MoneyInput value={bySource.extra ?? 0} onChange={(v) => setSource('extra', v)} />
              <span />
            </div>
          </>
        ) : (
          <>
            {p.incomes.map((i) => (
              <div className="row" key={i.key}><span>{i.label}</span><span className="num">{formatBRL(i.amount)}</span></div>
            ))}
            <Field label="Recebido (total)">
              <MoneyInput value={draft.incomeRealized} onChange={(v) => set({ incomeRealized: v ?? 0 })} />
            </Field>
            <button className="btn small" onClick={() => set({ incomeBySource: Object.fromEntries(p.incomes.map((i) => [i.key, i.amount])) })}>Detalhar por fonte</button>
          </>
        )}
        <div className="row strong">
          <span>Total recebido <small className="muted">previsto {formatBRL(p.totals.income)}</small></span>
          <span><b className="num">{formatBRL(r.totals.income)}</b> <Diff prev={p.totals.income} real={r.totals.income} inverse /></span>
        </div>
      </Card>

      <Card title={`Custos fixos (${sc.name})`}>
        {r.fixed.map((f) => {
          const pf = p.fixed.find((x) => x.costId === f.costId)!;
          return (
            <div className="pr" key={f.costId}>
              <span>
                {f.name}
                <small className="muted"> orçado {formatBRL(f.budget)}{pf.share < 1 ? ` · minha parte ${Math.round(pf.share * 100)}%` : ''}</small>
              </span>
              <MoneyInput
                value={draft.fixedRealized[f.costId] ?? f.budget}
                onChange={(v) => set({ fixedRealized: { ...draft.fixedRealized, [f.costId]: v ?? 0 } })}
              />
              <Diff prev={f.budget} real={f.total} />
            </div>
          );
        })}
      </Card>

      {p.debts.length > 0 && (
        <Card title="Parcelas de dívida">
          {p.debts.map((d) => {
            const debt = data.debts.find((x) => x.id === d.debtId)!;
            return (
              <label className="check row" key={d.debtId}>
                <span>
                  <input
                    type="checkbox"
                    checked={d.paid}
                    onChange={(e) => putDebt({ ...debt, paid: debt.paid.map((v, j) => (j === d.index ? e.target.checked : v)) })}
                  />{' '}
                  {d.name} — {d.index + 1}/{d.count}
                </span>
                <span className="num">{formatBRL(d.amount)}</span>
              </label>
            );
          })}
        </Card>
      )}

      <Card title="Gastos variáveis" actions={<a className="link small" href={`#/gastos/${month}`}>Lançamentos</a>}>
        {slices.length > 0 && <Donut slices={slices} total={r.totals.variable} />}
        <table className="table">
          <thead><tr><th>Categoria</th><th>Orçado</th><th>Real</th></tr></thead>
          <tbody>
            {p.variables
              .filter((v) => v.budget || r.variableByCategory[v.category])
              .map((v) => (
                <tr key={v.category}>
                  <td>{v.category}</td>
                  <td className="num">{formatBRL(v.budget)}</td>
                  <td className={`num ${(r.variableByCategory[v.category] ?? 0) > v.budget ? 'neg' : ''}`}>{formatBRL(r.variableByCategory[v.category] ?? 0)}</td>
                </tr>
              ))}
            {Object.keys(r.variableByCategory)
              .filter((c) => !data.settings.categories.includes(c))
              .map((c) => (
                <tr key={c}><td>{c}</td><td className="num">—</td><td className="num">{formatBRL(r.variableByCategory[c])}</td></tr>
              ))}
          </tbody>
        </table>
        <p className="muted small">O realizado vem dos lançamentos em <a href={`#/gastos/${month}`}>Gastos</a>.</p>
      </Card>

      <Card title="Resultado">
        <table className="table">
          <thead><tr><th></th><th>Previsto</th><th>Realizado</th></tr></thead>
          <tbody>
            {(['income', 'fixed', 'debts', 'variable'] as const).map((k) => (
              <tr key={k}>
                <td>{{ income: 'Entradas', fixed: 'Fixos', debts: 'Dívidas', variable: 'Variáveis' }[k]}</td>
                <td className="num">{formatBRL(p.totals[k])}</td>
                <td className="num">{formatBRL(r.totals[k])}</td>
              </tr>
            ))}
            <tr className="strong">
              <td>Sobra</td>
              <td className={`num ${p.totals.surplus < 0 ? 'neg' : ''}`}>{formatBRL(p.totals.surplus)}</td>
              <td className={`num ${r.totals.surplus < 0 ? 'neg' : 'pos'}`}>{formatBRL(r.totals.surplus)}</td>
            </tr>
          </tbody>
        </table>
        <Field label="Saldo guardado no fim do mês" hint="Quanto você tem guardado de fato (todas as contas/aplicações).">
          <MoneyInput value={draft.savedBalance} onChange={(v) => set({ savedBalance: v ?? 0 })} />
        </Field>
        <Field label="Observação do mês">
          <textarea className="input" rows={3} value={draft.note} placeholder="Contexto: imprevistos, mudanças, decisões…" onChange={(e) => set({ note: e.target.value })} />
        </Field>
        <button className="btn primary block" onClick={save}>{existing ? 'Atualizar fechamento' : 'Fechar mês'}</button>
        {existing && (
          <button className="btn block danger-text" onClick={() => confirm('Reabrir este mês (apagar o fechamento)?') && deleteClosing(month)}>
            Reabrir mês
          </button>
        )}
      </Card>
    </Page>
  );
}
