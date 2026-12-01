import { uid } from '../../core/defaults';
import { sum } from '../../core/money';
import { monthOf, todayKey } from '../../core/months';
import { activeScenario, fixedBudget, projectMonth } from '../../core/projection';
import type { FixedCost, SplitRule } from '../../core/types';
import { deleteFixed, putFixed } from '../../db/actions';
import { useState } from 'react';
import { Card, Field, Fold, Money, MoneyInput, MonthInput, Page, Row, toast, useBRL, useData } from '../components';
import { Icon } from '../icons';

export function Fixed() {
  const data = useData();
  const month = monthOf(todayKey());
  const sc = activeScenario(data);
  const p = projectMonth(data, sc, month);
  const upd = (c: FixedCost, patch: Partial<FixedCost>) => putFixed({ ...c, ...patch });
  const fmt = useBRL();
  const [fresh, setFresh] = useState<string | null>(null);

  return (
    <Page title="Custos fixos" back>
      <Card>
        <Row label="Total orçado" value={<Money v={sum(data.fixedCosts.map(fixedBudget))} />} />
        <Row label={`Minha parte em ${month.split('-').reverse().join('/')} (${sc.name})`} value={<Money v={p.totals.fixed} />} strong />
      </Card>
      {data.fixedCosts.map((c) => (
        <Fold
          key={c.id}
          label={c.name}
          defaultOpen={c.id === fresh}
          head={
            <>
              <span className="avatar"><Icon name="repeat" size={18} /></span>
              <span className="grow fold-title">
                <b>{c.name || 'Sem nome'}</b>
                <small className="muted">{SPLIT_LABEL(c.split)}{c.ceiling != null ? ` · teto ${fmt(c.ceiling)}` : ''}{c.dueDay ? ` · dia ${c.dueDay}` : ''}</small>
              </span>
              <b className="num">{fmt(fixedBudget(c))}</b>
            </>
          }
        >
          <div className="inline">
            <input className="input" value={c.name} placeholder="Nome" onChange={(e) => upd(c, { name: e.target.value })} />
            <button className="icon" aria-label="Remover" onClick={async () => { await deleteFixed(c.id); toast(`${c.name} removido.`, () => void putFixed(c)); }}><Icon name="trash" size={18} /></button>
          </div>
          <div className="grid3">
            <Field label="Valor típico"><MoneyInput value={c.amount} onChange={(v) => upd(c, { amount: v ?? 0 })} /></Field>
            <Field label="Mínimo"><MoneyInput value={c.rangeMin} placeholder="—" onChange={(v) => upd(c, { rangeMin: v })} /></Field>
            <Field label="Teto"><MoneyInput value={c.ceiling} placeholder="—" onChange={(v) => upd(c, { ceiling: v })} /></Field>
          </div>
          {c.ceiling != null && <p className="muted small">Orçado no teto: <Money v={c.ceiling} /></p>}
          <SplitEditor split={c.split} onChange={(split) => upd(c, { split })} />
          <div className="grid3">
            <Field label="Vence dia">
              <input className="input" type="number" inputMode="numeric" min={1} max={31} placeholder="—" value={c.dueDay ?? ''} onChange={(e) => { const n = parseInt(e.target.value, 10); upd(c, { dueDay: n >= 1 && n <= 31 ? n : null }); }} />
            </Field>
            <Field label="Começa em"><MonthInput value={c.startMonth} onChange={(v) => upd(c, { startMonth: v })} /></Field>
            <Field label="Termina em"><MonthInput value={c.endMonth} onChange={(v) => upd(c, { endMonth: v })} /></Field>
          </div>
        </Fold>
      ))}
      <button
        className="btn primary block with-icon"
        onClick={() => {
          const id = uid();
          setFresh(id);
          void putFixed({ id, name: 'Novo custo', amount: 0, split: { kind: 'mine' } });
        }}
      >
        <Icon name="plus" size={20} /> Custo fixo
      </button>
    </Page>
  );
}

const SPLIT_LABEL = (s: SplitRule) => (s.kind === 'mine' ? '100% meu' : s.kind === 'half' ? '50/50' : `${s.myPct}% meu`);

function SplitEditor({ split, onChange }: { split: SplitRule; onChange: (s: SplitRule) => void }) {
  const since = 'since' in split ? split.since ?? null : null;
  return (
    <div className="grid3">
      <Field label="Divisão">
        <select
          className="input"
          value={split.kind}
          onChange={(e) => {
            const k = e.target.value as SplitRule['kind'];
            onChange(k === 'mine' ? { kind: 'mine' } : k === 'half' ? { kind: 'half', since } : { kind: 'percent', myPct: 50, since });
          }}
        >
          <option value="mine">100% meu</option>
          <option value="half">50/50</option>
          <option value="percent">% minha</option>
        </select>
      </Field>
      {split.kind === 'percent' && (
        <Field label="Minha %"><MoneyInput value={split.myPct} onChange={(v) => onChange({ ...split, myPct: v ?? 0 })} /></Field>
      )}
      {split.kind !== 'mine' && (
        <Field label="Divide desde"><MonthInput value={since} onChange={(v) => onChange({ ...split, since: v })} /></Field>
      )}
    </div>
  );
}
