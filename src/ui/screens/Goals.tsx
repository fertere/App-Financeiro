import { useState } from 'react';
import { uid } from '../../core/defaults';
import { contribute, goalsPlan, type GoalStatus } from '../../core/goals';
import { monthLabel, monthOf, todayKey } from '../../core/months';
import type { Goal } from '../../core/types';
import { deleteGoal, putGoal } from '../../db/actions';
import { Card, Field, MoneyInput, MonthInput, Page, Progress, Row, toast, useBRL, useData } from '../components';
import { Icon } from '../icons';

/** Metas: quanto juntar até quando. O dinheiro sai do "Guardar" do plano do mês. */
export function Goals() {
  const data = useData();
  const fmt = useBRL();
  const month = monthOf(todayKey());
  const plan = goalsPlan(data, month);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [target, setTarget] = useState<number | null>(null);
  const [deadline, setDeadline] = useState<string | null>(null);

  async function add() {
    if (!name.trim() || !target) return toast('Informe o nome e o valor da meta.');
    await putGoal({ id: uid(), name: name.trim(), target, targetMonth: deadline, contributions: {}, createdAt: new Date().toISOString() });
    setAdding(false);
    setName('');
    setTarget(null);
    setDeadline(null);
  }

  return (
    <Page title="Metas" back="#/mais">
      <Card title={`Este mês (${monthLabel(month)})`} actions={<a className="link small" href={`#/plano/${month}`}>Plano do mês</a>}>
        <Row label="As metas com prazo pedem" value={fmt(plan.needed)} />
        <Row label='"Guardar" no plano do mês' value={fmt(plan.saving)} />
        <p className={`small ${plan.gap < 0 ? 'neg' : 'muted'}`}>
          {plan.goals.length === 0
            ? 'Crie uma meta para ver quanto guardar por mês.'
            : plan.gap < 0
              ? `Faltam ${fmt(-plan.gap)} no "Guardar" para manter os prazos. Ajuste o plano do mês ou estique um prazo.`
              : plan.gap > 0
                ? `Sobram ${fmt(plan.gap)} para metas sem prazo.`
                : 'O plano cobre exatamente as metas com prazo.'}
        </p>
      </Card>

      {plan.goals.map((s) => (
        <GoalCard key={s.goal.id} s={s} month={month} />
      ))}

      {adding ? (
        <Card title="Nova meta">
          <Field label="Nome">
            <input className="input" value={name} placeholder="Reserva de emergência, viagem…" onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Quanto juntar">
            <MoneyInput value={target} onChange={setTarget} />
          </Field>
          <Field label="Até quando (opcional)" hint="Sem prazo, o app estima quando você chega pelo ritmo dos últimos 3 meses.">
            <MonthInput value={deadline} onChange={setDeadline} />
          </Field>
          <div className="grid2 tight">
            <button className="btn block" onClick={() => setAdding(false)}>Cancelar</button>
            <button className="btn primary block" onClick={() => void add()}>Criar meta</button>
          </div>
        </Card>
      ) : (
        <button className="btn primary block with-icon" onClick={() => setAdding(true)}>
          <Icon name="plus" size={20} /> Nova meta
        </button>
      )}
      <p className="muted small center">Metas são suas: o app só faz as contas. Ele não indica onde guardar ou investir.</p>
    </Page>
  );
}

function GoalCard({ s, month }: { s: GoalStatus; month: string }) {
  const fmt = useBRL();
  const g = s.goal;
  const [value, setValue] = useState<number | null>(g.contributions[month] ?? null);
  const save = (gg: Goal) => putGoal(gg);
  const sub = s.done
    ? 'Meta atingida!'
    : s.late
      ? `Prazo (${monthLabel(g.targetMonth!)}) passou. Faltam ${fmt(s.left)}.`
      : s.perMonth !== null
        ? `Guardar ${fmt(s.perMonth)}/mês até ${monthLabel(g.targetMonth!)} (${s.monthsLeft} ${s.monthsLeft === 1 ? 'mês' : 'meses'})`
        : s.etaMonths !== null
          ? `No ritmo atual, chega em ~${s.etaMonths} ${s.etaMonths === 1 ? 'mês' : 'meses'}`
          : 'Sem prazo. Registre o que guardar para ver a estimativa.';
  return (
    <Card
      title={g.name}
      actions={
        <button
          className="icon"
          aria-label={`Apagar meta ${g.name}`}
          onClick={async () => {
            await deleteGoal(g.id);
            toast('Meta apagada.', () => void putGoal(g));
          }}
        >
          <Icon name="trash" size={18} />
        </button>
      }
    >
      <div className="budget-head">
        <span className="num">{fmt(s.saved)}</span>
        <span className="muted small">de {fmt(g.target)} · {Math.round(s.ratio * 100)}%</span>
      </div>
      <Progress ratio={s.ratio} near={2} label={`${g.name}: progresso`} />
      <p className={`small ${s.late ? 'neg' : 'muted'}`}>{sub}</p>
      {!s.done && (
        <div className="inline">
          <MoneyInput value={value} placeholder={`Guardado em ${monthLabel(month)}`} onChange={setValue} />
          <button
            className="btn small"
            onClick={async () => {
              await save(contribute(g, month, value ?? 0));
              toast(value ? `Registrado: ${fmt(value)} para ${g.name}.` : 'Registro do mês removido.');
            }}
          >
            Registrar
          </button>
        </div>
      )}
    </Card>
  );
}
