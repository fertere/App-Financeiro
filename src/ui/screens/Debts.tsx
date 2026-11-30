import { uid } from '../../core/defaults';
import { round2 } from '../../core/money';
import { addMonths, monthLabel, todayKey } from '../../core/months';
import type { Debt } from '../../core/types';
import { deleteDebt, putDebt } from '../../db/actions';
import { Card, Field, Money, MoneyInput, MonthInput, Page, Row, toast, useData } from '../components';
import { Icon } from '../icons';

export function Debts() {
  const data = useData();
  const today = todayKey();
  const upd = (d: Debt, patch: Partial<Debt>) => {
    const next = { ...d, ...patch };
    next.paid = Array.from({ length: next.count }, (_, i) => !!next.paid[i]);
    return putDebt(next);
  };
  return (
    <Page title="Dívidas parceladas" back>
      {data.debts.map((d) => {
        const paid = d.paid.filter(Boolean).length;
        return (
          <Card key={d.id}>
            <div className="inline">
              <input className="input" value={d.name} onChange={(e) => upd(d, { name: e.target.value })} />
              <button className="icon" aria-label="Remover" onClick={async () => { await deleteDebt(d.id); toast(`${d.name} removida.`, () => void putDebt(d)); }}><Icon name="trash" size={18} /></button>
            </div>
            <div className="grid2">
              <Field label="Parcela"><MoneyInput value={d.installment} onChange={(v) => upd(d, { installment: v ?? 0 })} /></Field>
              <Field label="Nº de parcelas">
                <input className="input" inputMode="numeric" value={d.count} onChange={(e) => upd(d, { count: Math.max(1, Math.min(360, Number(e.target.value) || 1)) })} />
              </Field>
              <Field label="1ª parcela em"><MonthInput value={d.startMonth} onChange={(v) => v && upd(d, { startMonth: v })} /></Field>
              <Field label="Dia de vencimento">
                <input className="input" inputMode="numeric" value={d.dueDay} onChange={(e) => upd(d, { dueDay: Math.max(1, Math.min(31, Number(e.target.value) || 1)) })} />
              </Field>
            </div>
            <Row label={`${paid} de ${d.count} pagas`} value={<span>restam <Money v={round2((d.count - paid) * d.installment)} /></span>} />
            <ul className="installments">
              {Array.from({ length: d.count }, (_, i) => {
                const m = addMonths(d.startMonth, i);
                const overdue = !d.paid[i] && today > `${m}-${String(Math.min(d.dueDay, 28)).padStart(2, '0')}`;
                return (
                  <li key={i} className={overdue ? 'overdue' : ''}>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={!!d.paid[i]}
                        onChange={(e) => upd(d, { paid: d.paid.map((p, j) => (j === i ? e.target.checked : p)) })}
                      />
                      {i + 1}ª — {monthLabel(m)} {overdue && <span className="tag danger">vencida</span>}
                    </label>
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}
      <button
        className="btn primary block"
        onClick={() => putDebt({ id: uid(), name: 'Nova dívida', installment: 0, count: 1, startMonth: today.slice(0, 7), dueDay: 10, paid: [false] })}
      >
        + Dívida
      </button>
    </Page>
  );
}
