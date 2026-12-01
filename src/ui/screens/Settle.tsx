import { settleAll, settlement, owedByPartner } from '../../core/shared';
import { putExpenses, saveSettings } from '../../db/actions';
import { Card, Page, toast, useBRL, useData } from '../components';
import { Icon } from '../icons';
import { haptic } from '../platform';

/** Acerto de contas dos gastos divididos: quem pagou e quanto um deve ao outro. */
export function Settle() {
  const data = useData();
  const fmt = useBRL();
  const s = settlement(data.expenses);
  const name = data.settings.partnerName.trim() || 'Outra pessoa';

  async function settle() {
    const changed = settleAll(data.expenses);
    if (!changed.length) return;
    const before = data.expenses.filter((e) => changed.some((c) => c.id === e.id));
    await putExpenses(changed);
    void haptic('success');
    toast('Contas acertadas.', () => void putExpenses(before));
  }

  return (
    <Page title="Acerto de contas" back="#/">
      <section className={`hero compact ${s.net < 0 ? 'negative' : ''}`}>
        <div className="hero-top"><span>{s.net === 0 ? 'Tudo acertado' : s.net > 0 ? `${name} te deve` : `Você deve a ${name}`}</span></div>
        <div className="hero-big"><span className="num">{fmt(Math.abs(s.net))}</span></div>
        <div className="hero-stats">
          <div><div><small>{name} deve</small><b className="num">{fmt(s.partnerOwes)}</b></div></div>
          <div><div><small>Você deve</small><b className="num">{fmt(s.iOwe)}</b></div></div>
        </div>
      </section>

      <Card title="Com quem você divide">
        <input
          className="input"
          placeholder="Nome (ex.: namorada)"
          defaultValue={data.settings.partnerName}
          onBlur={(e) => e.target.value !== data.settings.partnerName && saveSettings({ ...data.settings, partnerName: e.target.value.trim() })}
          aria-label="Nome de quem divide os gastos"
        />
        <p className="muted small">Marque "Dividido" ao lançar um gasto. Na sobra entra só a sua parte.</p>
      </Card>

      <Card title={`Em aberto (${s.open.length})`}>
        {s.open.length === 0 ? (
          <p className="muted small">Nenhum gasto dividido em aberto.</p>
        ) : (
          <ul className="tx">
            {s.open.map((e) => {
              const o = owedByPartner(e);
              return (
                <li key={e.id}>
                  <span className="avatar"><Icon name="users" size={18} /></span>
                  <div className="grow">
                    <b>{e.note || e.category}</b>
                    <small className="muted">
                      {e.date.split('-').reverse().slice(0, 2).join('/')} · {fmt(e.amount)} · {e.shared!.paidBy === 'me' ? 'você pagou' : `${name} pagou`}
                    </small>
                  </div>
                  <span className={`num ${o < 0 ? 'neg' : 'pos'}`}>{o > 0 ? '+' : '−'}{fmt(Math.abs(o))}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {s.open.length > 0 && (
        <button className="btn primary block" onClick={settle}>Marcar tudo como acertado</button>
      )}
    </Page>
  );
}
