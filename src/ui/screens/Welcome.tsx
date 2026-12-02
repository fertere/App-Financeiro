import { useState } from 'react';
import { emptyData } from '../../core/defaults';
import { monthOf, todayKey } from '../../core/months';
import { INCOME_TYPE_LABEL, onboardingData, type IncomeType } from '../../core/onboarding';
import { replaceAll } from '../../db/db';
import { sampleData } from '../../sample/sample';
import { Field, MoneyInput } from '../components';
import { Icon, type IconName } from '../icons';

const POINTS: [IconName, string][] = [
  ['calendarCheck', 'Veja onde entra e onde sai o seu dinheiro'],
  ['chart', 'Planeje o mês e veja o ano inteiro'],
  ['send', 'Exporte tudo para analisar no Claude'],
];

const FIXED_SUGGESTIONS = ['Aluguel', 'Condomínio', 'Energia', 'Água', 'Internet', 'Celular', 'Academia'];

/** Primeira abertura: apresentação + assistente de 2 passos (renda; custos fixos e saldo). */
export function Welcome() {
  const [step, setStep] = useState(0);
  const [type, setType] = useState<IncomeType>('clt');
  const [income, setIncome] = useState<number | null>(null);
  const [startDate, setStartDate] = useState('');
  const [fixed, setFixed] = useState<{ name: string; amount: number | null }[]>([{ name: 'Aluguel', amount: null }]);
  const [saved, setSaved] = useState<number | null>(null);

  function finish() {
    void replaceAll(
      onboardingData({
        incomeType: type,
        income: income ?? 0,
        startDate,
        fixed: fixed.map((f) => ({ name: f.name, amount: f.amount ?? 0 })),
        saved: saved ?? 0,
        month: monthOf(todayKey()),
      }),
    );
  }

  if (step === 0)
    return (
      <main className="page welcome screen dir-fwd">
        <div className="welcome-logo" aria-hidden="true">
          <Icon name="wallet" size={40} />
        </div>
        <h1>Finanças</h1>
        <p className="welcome-lead">Organize o mês e o ano direto no celular. Tudo fica salvo só neste aparelho, sem conta e sem internet.</p>
        <ul className="welcome-points">
          {POINTS.map(([icon, text]) => (
            <li key={text}>
              <span className="menu-ico"><Icon name={icon} size={20} /></span>
              {text}
            </li>
          ))}
        </ul>
        <button className="btn primary block" onClick={() => setStep(1)}>Configurar em 1 minuto</button>
        <button className="btn block" onClick={() => replaceAll(sampleData())}>Ver com dados de exemplo</button>
        <button className="btn block ghost" onClick={() => replaceAll(emptyData())}>Começar do zero</button>
        <p className="muted small center">Já tem um backup? Comece do zero e restaure em Configurações → Backup.</p>
      </main>
    );

  if (step === 1)
    return (
      <main className="page welcome screen dir-fwd">
        <p className="muted small">Passo 1 de 2</p>
        <h1 className="welcome-step">Como você recebe?</h1>
        <div className="choice-list" role="radiogroup" aria-label="Tipo de renda">
          {(Object.keys(INCOME_TYPE_LABEL) as IncomeType[]).map((t) => (
            <button key={t} role="radio" aria-checked={type === t} className={`choice ${type === t ? 'on' : ''}`} onClick={() => setType(t)}>
              {INCOME_TYPE_LABEL[t]}
            </button>
          ))}
        </div>
        {type === 'clt' && (
          <>
            <Field label="Salário bruto" hint="O app calcula INSS e IR. Descontos como plano de saúde e VR você ajusta depois em Perfil e renda.">
              <MoneyInput value={income} onChange={setIncome} autoFocus />
            </Field>
            <Field label="Começou nesse emprego há menos de um mês? Informe a data" hint="Deixe vazio se já trabalha lá há mais tempo.">
              <input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </Field>
          </>
        )}
        {type !== 'clt' && type !== 'sem' && (
          <Field label="Quanto entra por mês, em média (já líquido)" hint="Depois dá para somar outras rendas em Perfil e renda.">
            <MoneyInput value={income} onChange={setIncome} autoFocus />
          </Field>
        )}
        {type === 'sem' && <p className="muted">Tudo bem. O app vai focar no que sai; quando entrar dinheiro, registre em Perfil e renda.</p>}
        <div className="grid2 tight">
          <button className="btn block" onClick={() => setStep(0)}>Voltar</button>
          <button className="btn primary block" onClick={() => setStep(2)}>Continuar</button>
        </div>
      </main>
    );

  const missing = FIXED_SUGGESTIONS.filter((s) => !fixed.some((f) => f.name === s));
  return (
    <main className="page welcome screen dir-fwd">
      <p className="muted small">Passo 2 de 2</p>
      <h1 className="welcome-step">Contas de todo mês</h1>
      <p className="muted">Os custos fixos principais. Teto, divisão com outra pessoa e vencimento você ajusta depois.</p>
      {fixed.map((f, i) => (
        <div className="inline" key={i}>
          <input className="input" value={f.name} placeholder="Nome" aria-label="Nome do custo" onChange={(e) => setFixed(fixed.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
          <MoneyInput value={f.amount} placeholder="R$" onChange={(v) => setFixed(fixed.map((x, j) => (j === i ? { ...x, amount: v } : x)))} />
          <button className="icon" aria-label={`Remover ${f.name || 'custo'}`} onClick={() => setFixed(fixed.filter((_, j) => j !== i))}>
            <Icon name="x" size={18} />
          </button>
        </div>
      ))}
      <div className="chips">
        {missing.map((s) => (
          <button key={s} className="chip small" onClick={() => setFixed([...fixed, { name: s, amount: null }])}>+ {s}</button>
        ))}
        <button className="chip small" onClick={() => setFixed([...fixed, { name: '', amount: null }])}>+ Outro</button>
      </div>
      <Field label="Quanto você tem guardado hoje" hint="Opcional. Serve para acompanhar se o saldo sobe ou desce.">
        <MoneyInput value={saved} onChange={setSaved} />
      </Field>
      <div className="grid2 tight">
        <button className="btn block" onClick={() => setStep(1)}>Voltar</button>
        <button className="btn primary block" onClick={finish}>Pronto</button>
      </div>
    </main>
  );
}
