import { useState } from 'react';
import { uid } from '../../core/defaults';
import { monthLabel, monthOf, todayKey } from '../../core/months';
import { netWorthAt, netWorthChange, netWorthSeries } from '../../core/netWorth';
import type { NetWorthKind } from '../../core/types';
import { deleteNetWorthItem, putNetWorthItem } from '../../db/actions';
import { SavingsLine } from '../charts';
import { Card, Money, MoneyInput, Page, toast, useBRL, useData } from '../components';
import { Icon } from '../icons';

/** Patrimônio líquido: o que você tem − o que você deve, com a evolução mês a mês. */
export function NetWorth() {
  const data = useData();
  const fmt = useBRL();
  const month = monthOf(todayKey());
  const { lines, point } = netWorthAt(data, month);
  // Evolução a partir do 1º mês com algum dado (fechamento, item ou dívida), até 12 meses.
  const first = [...data.closings.map((c) => c.month), ...data.netWorthItems.flatMap((i) => Object.keys(i.values)), ...data.debts.map((d) => d.startMonth)].sort()[0] ?? month;
  const series = netWorthSeries(data, month, 12).filter((p) => p.month >= first);
  const change = netWorthChange(data, month);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<NetWorthKind>('asset');
  const [value, setValue] = useState<number | null>(null);

  async function add() {
    if (!name.trim() || value == null) return toast('Informe nome e valor.');
    await putNetWorthItem({ id: uid(), name: name.trim(), kind, values: { [month]: value } });
    setName('');
    setValue(null);
  }

  const section = (k: NetWorthKind) => (
    <Card title={k === 'asset' ? 'O que você tem' : 'O que você deve'} actions={<b className="num">{fmt(k === 'asset' ? point.assets : point.liabilities)}</b>}>
      <ul className="tx">
        {lines.filter((l) => l.kind === k).map((l) => {
          const item = data.netWorthItems.find((i) => i.id === l.id);
          return (
            <li key={l.id}>
              <span className="avatar"><Icon name={l.auto ? (k === 'asset' ? 'wallet' : 'card') : k === 'asset' ? 'coins' : 'arrowOut'} size={18} /></span>
              <div className="grow">
                <b>{l.name}</b>
                <small className="muted">{l.auto ? 'automático' : `atualize quando mudar · ${monthLabel(month)}`}</small>
              </div>
              {item ? (
                <>
                  <MoneyInput value={l.value} onChange={(v) => void putNetWorthItem({ ...item, values: { ...item.values, [month]: v ?? 0 } })} />
                  <button className="icon" aria-label={`Remover ${l.name}`} onClick={async () => { await deleteNetWorthItem(item.id); toast(`${item.name} removido.`, () => void putNetWorthItem(item)); }}>
                    <Icon name="trash" size={18} />
                  </button>
                </>
              ) : (
                <span className="num">{fmt(l.value)}</span>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );

  return (
    <Page title="Patrimônio" back="#/mais">
      <section className={`hero compact ${point.net < 0 ? 'negative' : ''}`}>
        <div className="hero-top"><span>Patrimônio líquido · {monthLabel(month)}</span></div>
        <div className="hero-big"><Money v={point.net} animate /></div>
        <div className="hero-stats">
          <div><div><small>Tem</small><b className="num">{fmt(point.assets)}</b></div></div>
          <div><div><small>Deve</small><b className="num">{fmt(point.liabilities)}</b></div></div>
        </div>
        <div className="hero-allow"><span>{change >= 0 ? '▲' : '▼'} {fmt(Math.abs(change))} em relação ao mês passado</span></div>
      </section>

      {series.length >= 2 && (
        <Card title="Evolução">
          <SavingsLine points={series.map((p) => ({ month: p.month, value: p.net, projected: false }))} />
        </Card>
      )}

      {section('asset')}
      {section('liability')}

      <Card title="Adicionar item">
        <div className="segmented two" role="radiogroup" aria-label="Tipo">
          {(['asset', 'liability'] as const).map((k) => (
            <button key={k} role="radio" aria-checked={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>
              {k === 'asset' ? 'Tenho' : 'Devo'}
            </button>
          ))}
        </div>
        <div className="inline">
          <input className="input" placeholder={kind === 'asset' ? 'Ex.: FGTS, investimento, carro' : 'Ex.: empréstimo, financiamento'} value={name} onChange={(e) => setName(e.target.value)} />
          <MoneyInput value={value} onChange={setValue} placeholder="Valor" />
        </div>
        <button className="btn primary block" onClick={add}>Adicionar</button>
        <p className="muted small">Saldo guardado e dívidas parceladas entram sozinhos. Atualize os outros valores quando mudarem: cada mês guarda o seu.</p>
      </Card>
    </Page>
  );
}
