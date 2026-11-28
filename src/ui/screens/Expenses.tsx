import { useState } from 'react';
import { isBigPurchase, monthsOfSurplus } from '../../core/alerts';
import { uid } from '../../core/defaults';
import { formatBRL, sum } from '../../core/money';
import { addMonths, monthLong, monthOf, todayKey } from '../../core/months';
import { deleteExpense, putExpense } from '../../db/actions';
import { Card, MoneyInput, Page, Row, Money, toast, useData } from '../components';

export function Expenses() {
  const data = useData();
  const today = todayKey();
  const [amount, setAmount] = useState<number | null>(null);
  const [category, setCategory] = useState(data.settings.categories[0] ?? 'Outros');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today);
  const [warning, setWarning] = useState<string | null>(null);
  const [month, setMonth] = useState(monthOf(today));
  const [formKey, setFormKey] = useState(0);

  const preview = amount && isBigPurchase(data, { amount }) ? monthsOfSurplus(data, amount, monthOf(date)) : null;

  async function save() {
    if (!amount || amount <= 0) return toast('Informe o valor.');
    await putExpense({ id: uid(), date, amount, category, note: note.trim() || undefined });
    if (isBigPurchase(data, { amount })) {
      const n = monthsOfSurplus(data, amount, monthOf(date));
      setWarning(
        n === null
          ? `Compra de ${formatBRL(amount)} com sobra média não positiva: ela sai direto do saldo guardado.`
          : `Compra de ${formatBRL(amount)} equivale a ${String(n).replace('.', ',')} mês(es) de sobra prevista.`,
      );
    } else setWarning(null);
    toast('Lançado.');
    setAmount(null);
    setNote('');
    setFormKey((k) => k + 1);
  }

  const list = data.expenses.filter((e) => monthOf(e.date) === month);
  const byCat = data.settings.categories
    .map((c) => ({ c, v: sum(list.filter((e) => e.category === c).map((e) => e.amount)), b: data.settings.variableBudgets[c] ?? 0 }))
    .filter((x) => x.v || x.b);

  return (
    <Page title="Gastos variáveis">
      <Card title="Lançamento rápido">
        <div key={formKey}>
          <MoneyInput value={amount} onChange={setAmount} autoFocus />
        </div>
        <div className="chips">
          {data.settings.categories.map((c) => (
            <button key={c} className={`chip ${c === category ? 'on' : ''}`} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="inline">
          <input className="input" placeholder="Nota (ex.: Uber, barbeiro)" value={note} onChange={(e) => setNote(e.target.value)} />
          <input className="input narrow" type="date" value={date} onChange={(e) => setDate(e.target.value || today)} />
        </div>
        {preview !== null && <p className="alert info">Isso equivale a {String(preview).replace('.', ',')} mês(es) de sobra prevista.</p>}
        <button className="btn primary block" onClick={save}>Lançar</button>
        {warning && <p className="alert warning">{warning}</p>}
      </Card>

      <div className="month-nav">
        <button className="icon" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mês anterior">‹</button>
        <strong>{monthLong(month)}</strong>
        <button className="icon" onClick={() => setMonth(addMonths(month, 1))} aria-label="Próximo mês">›</button>
      </div>

      <Card title="Por categoria">
        {byCat.length === 0 && <p className="muted">Nada lançado neste mês.</p>}
        {byCat.map((x) => (
          <Row key={x.c} label={x.c} sub={x.b ? `orçado ${formatBRL(x.b)}` : undefined} value={<span className={x.b && x.v > x.b ? 'neg' : ''}><Money v={x.v} /></span>} />
        ))}
        {list.length > 0 && <Row label="Total" value={<Money v={sum(list.map((e) => e.amount))} />} strong />}
      </Card>

      <Card title="Lançamentos">
        <ul className="list">
          {list.map((e) => (
            <li key={e.id}>
              <div>
                <strong>{e.note || e.category}</strong>
                <small className="muted"> {e.category} · {e.date.split('-').reverse().slice(0, 2).join('/')}</small>
              </div>
              <span className="num">{formatBRL(e.amount)}</span>
              <button className="icon" aria-label="Apagar" onClick={() => confirm('Apagar lançamento?') && deleteExpense(e.id)}>×</button>
            </li>
          ))}
        </ul>
      </Card>
    </Page>
  );
}
