import { useState } from 'react';
import { addMonths, monthLong } from '../../core/months';
import type { BudgetPlan } from '../../core/types';
import { assignRestToSaving, startPlan, zeroBased } from '../../core/zeroBased';
import { deleteBudgetPlan, putBudgetPlan } from '../../db/actions';
import { Card, MoneyInput, Page, Row, toast, useBRL, useData } from '../components';
import { Icon } from '../icons';

/** Orçamento base zero: cada real da renda prevista do mês recebe um destino. */
export function Plan({ month: initial }: { month: string }) {
  const data = useData();
  const fmt = useBRL();
  const [month, setMonth] = useState(initial);
  const v = zeroBased(data, month);
  const plan = data.budgetPlans.find((p) => p.month === month);
  const prevPlan = data.budgetPlans.find((p) => p.month === addMonths(month, -1));

  // Editar sem plano cria o plano do mês a partir do padrão (ou do mês anterior).
  const base = (): BudgetPlan => plan ?? startPlan(data, month, prevPlan);
  const setBudget = (c: string, val: number | null) => {
    const p = base();
    void putBudgetPlan({ ...p, budgets: { ...p.budgets, [c]: val ?? 0 } });
  };
  const setSaving = (val: number | null) => void putBudgetPlan({ ...base(), saving: val ?? 0 });
  const state = v.unassigned === 0 ? 'ok' : v.unassigned > 0 ? 'left' : 'over';

  return (
    <Page title="Plano do mês" back="#/mes">
      <div className="month-nav">
        <button className="icon" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mês anterior"><Icon name="chevronLeft" /></button>
        <strong>{monthLong(month)}</strong>
        <button className="icon" onClick={() => setMonth(addMonths(month, 1))} aria-label="Próximo mês"><Icon name="chevronRight" /></button>
      </div>

      <section className={`zb-head ${state}`}>
        <small>{state === 'ok' ? 'Cada real tem destino' : state === 'left' ? 'Falta dar destino a' : 'Destinou a mais'}</small>
        <b className="num">{fmt(Math.abs(v.unassigned))}</b>
        {state !== 'ok' && (
          <button className="btn small" onClick={() => void putBudgetPlan(assignRestToSaving(base(), v))}>
            {state === 'left' ? 'Mandar o resto para Guardar' : 'Tirar a diferença de Guardar'}
          </button>
        )}
      </section>

      <Card title="Renda e compromissos">
        <Row label="Renda prevista" value={<b className="num pos">{fmt(v.income)}</b>} />
        <Row label="Custos fixos (sua parte)" value={<span className="num">−{fmt(v.fixed)}</span>} />
        <Row label="Parcelas de dívida" value={<span className="num">−{fmt(v.debts)}</span>} />
        <Row label="Livre para distribuir" value={<b className="num">{fmt(v.income - v.fixed - v.debts)}</b>} strong />
      </Card>

      <Card title="Destino do resto" actions={<span className="muted small">{plan ? 'plano deste mês' : 'usando o padrão'}</span>}>
        {v.budgets.map((b) => (
          <div className="pr zb-row" key={b.category}>
            <span>{b.category}</span>
            <MoneyInput value={b.budget} onChange={(x) => setBudget(b.category, x)} />
          </div>
        ))}
        <div className="pr zb-row strong">
          <span>Guardar <small className="muted">reserva, metas</small></span>
          <MoneyInput value={v.saving} onChange={setSaving} />
        </div>
        <p className="muted small">
          Mudou um valor? Ele vale só para {monthLong(month)}. O padrão dos outros meses fica em Configurações → Categorias.
        </p>
        {!plan && (
          <button className="btn block" onClick={() => void putBudgetPlan(startPlan(data, month, prevPlan)).then(() => toast('Plano criado: o que sobrou foi para Guardar.'))}>
            Criar plano deste mês{prevPlan ? ' (copiar o do mês anterior)' : ''}
          </button>
        )}
        {plan && (
          <button className="btn block danger-text" onClick={async () => { await deleteBudgetPlan(month); toast('Voltou ao orçamento padrão.', () => void putBudgetPlan(plan)); }}>
            Voltar ao orçamento padrão
          </button>
        )}
      </Card>
    </Page>
  );
}
