import { uid } from '../../core/defaults';
import { monthOf, todayKey } from '../../core/months';
import { payslip, plrNet, thirteenth } from '../../core/payroll';
import type { EventualIncome, Profile as P, RecurringIncome } from '../../core/types';
import { saveProfile } from '../../db/actions';
import { Card, Field, Money, MoneyInput, MonthInput, Page, Row, useData } from '../components';

const KIND_LABEL: Record<RecurringIncome['kind'], string> = { pj: 'PJ', mei: 'MEI', autonomo: 'Autônomo', outro: 'Outro' };
const EV_LABEL: Record<EventualIncome['kind'], string> = { plr: 'PLR', ferias: 'Férias', outro: 'Outro' };

export function Profile() {
  const data = useData();
  const p = data.profile;
  const tax = data.settings.tax;
  const set = (patch: Partial<P>) => saveProfile({ ...p, ...patch });
  const setClt = (patch: Partial<P['clt']>) => set({ clt: { ...p.clt, ...patch } });
  const month = monthOf(todayKey());
  const slip = p.clt.enabled ? payslip(p.clt, tax, month) : null;
  const t13 = p.clt.enabled && p.clt.startDate ? thirteenth(p.clt, tax, Number(month.slice(0, 4))) : null;

  const updRec = (id: string, patch: Partial<RecurringIncome>) =>
    set({ recurring: p.recurring.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  const updEv = (id: string, patch: Partial<EventualIncome>) =>
    set({ eventual: p.eventual.map((r) => (r.id === id ? { ...r, ...patch } : r)) });

  return (
    <Page title="Perfil e renda" back>
      <Card title="Renda CLT" actions={<Toggle checked={p.clt.enabled} onChange={(v) => setClt({ enabled: v })} />}>
        {p.clt.enabled && (
          <>
            <Field label="Salário bruto">
              <MoneyInput value={p.clt.grossSalary} onChange={(v) => setClt({ grossSalary: v ?? 0 })} />
            </Field>
            <Field label="Data de início" hint="O 1º salário é proporcional (bruto × dias ÷ 30) e cai no mês seguinte.">
              <input className="input" type="date" value={p.clt.startDate} onChange={(e) => setClt({ startDate: e.target.value })} />
            </Field>
            <Field label="Plano de saúde (desconto em folha)">
              <MoneyInput value={p.clt.healthPlan} onChange={(v) => setClt({ healthPlan: v ?? 0 })} />
            </Field>
            <div className="grid2">
              <Field label="VR por mês" hint="Fora do caixa">
                <MoneyInput value={p.clt.mealVoucherMonthly} onChange={(v) => setClt({ mealVoucherMonthly: v ?? 0 })} />
              </Field>
              <Field label="Desconto do VR (%)">
                <MoneyInput
                  value={round(p.clt.mealVoucherDiscountPct * 100)}
                  onChange={(v) => setClt({ mealVoucherDiscountPct: (v ?? 0) / 100 })}
                />
              </Field>
            </div>
            <div className="field-label">Outros descontos</div>
            {p.clt.otherDeductions.map((d) => (
              <div className="inline" key={d.id}>
                <input
                  className="input"
                  value={d.name}
                  placeholder="Nome"
                  onChange={(e) => setClt({ otherDeductions: p.clt.otherDeductions.map((x) => (x.id === d.id ? { ...x, name: e.target.value } : x)) })}
                />
                <MoneyInput
                  value={d.amount}
                  onChange={(v) => setClt({ otherDeductions: p.clt.otherDeductions.map((x) => (x.id === d.id ? { ...x, amount: v ?? 0 } : x)) })}
                />
                <button className="icon" aria-label="Remover" onClick={() => setClt({ otherDeductions: p.clt.otherDeductions.filter((x) => x.id !== d.id) })}>
                  ×
                </button>
              </div>
            ))}
            <button className="btn small" onClick={() => setClt({ otherDeductions: [...p.clt.otherDeductions, { id: uid(), name: '', amount: 0 }] })}>
              + Desconto
            </button>
            <label className="check">
              <input type="checkbox" checked={p.clt.receives13th} onChange={(e) => setClt({ receives13th: e.target.checked })} /> Recebe 13º
            </label>
          </>
        )}
      </Card>

      {slip && (
        <Card title="Holerite (mês cheio)">
          <Row label="Bruto" value={<Money v={slip.gross} />} />
          <Row label="INSS" value={<Money v={-slip.inss} />} />
          <Row label="IR" value={<Money v={-slip.irrf} />} />
          <Row label="Plano de saúde" value={<Money v={-slip.healthPlan} />} />
          <Row label="VR" value={<Money v={-slip.mealVoucherDiscount} />} />
          {slip.other.map((o, i) => (
            <Row key={i} label={o.name || 'Outro'} value={<Money v={-o.amount} />} />
          ))}
          <Row label="Líquido" value={<Money v={slip.net} />} strong />
          {t13 && (
            <p className="muted small">
              13º {t13.year} ({t13.avos}/12): 1ª parcela <Money v={t13.first.amount} /> em novembro; 2ª <Money v={t13.second.amount} /> em dezembro.
            </p>
          )}
        </Card>
      )}

      <Card title="Rendas recorrentes" actions={
        <button className="btn small" onClick={() => set({ recurring: [...p.recurring, { id: uid(), name: '', kind: 'outro', amount: 0 }] })}>+ Adicionar</button>
      }>
        <p className="muted small">Valores já líquidos (YouTube, PJ, MEI, freelas).</p>
        {p.recurring.map((r) => (
          <div className="item" key={r.id}>
            <div className="inline">
              <input className="input" placeholder="Nome" value={r.name} onChange={(e) => updRec(r.id, { name: e.target.value })} />
              <select className="input narrow" value={r.kind} onChange={(e) => updRec(r.id, { kind: e.target.value as RecurringIncome['kind'] })}>
                {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <button className="icon" aria-label="Remover" onClick={() => set({ recurring: p.recurring.filter((x) => x.id !== r.id) })}>×</button>
            </div>
            <div className="grid3">
              <Field label="Valor/mês"><MoneyInput value={r.amount} onChange={(v) => updRec(r.id, { amount: v ?? 0 })} /></Field>
              <Field label="Desde"><MonthInput value={r.startMonth} onChange={(v) => updRec(r.id, { startMonth: v })} /></Field>
              <Field label="Até"><MonthInput value={r.endMonth} onChange={(v) => updRec(r.id, { endMonth: v })} /></Field>
            </div>
          </div>
        ))}
      </Card>

      <Card title="Rendas eventuais" actions={
        <button className="btn small" onClick={() => set({ eventual: [...p.eventual, { id: uid(), name: 'PLR', kind: 'plr', amount: 0, month, confirmed: false }] })}>+ Adicionar</button>
      }>
        <p className="muted small">O 13º é calculado pela renda CLT. PLR: informe o bruto (sem INSS; IR pela tabela própria). Férias e outros: valor líquido.</p>
        {p.eventual.map((e) => (
          <div className="item" key={e.id}>
            <div className="inline">
              <input className="input" placeholder="Nome" value={e.name} onChange={(ev) => updEv(e.id, { name: ev.target.value })} />
              <select className="input narrow" value={e.kind} onChange={(ev) => updEv(e.id, { kind: ev.target.value as EventualIncome['kind'] })}>
                {Object.entries(EV_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <button className="icon" aria-label="Remover" onClick={() => set({ eventual: p.eventual.filter((x) => x.id !== e.id) })}>×</button>
            </div>
            <div className="grid2">
              <Field label="Valor"><MoneyInput value={e.amount} onChange={(v) => updEv(e.id, { amount: v ?? 0 })} /></Field>
              <Field label="Mês de pagamento"><MonthInput value={e.month} onChange={(v) => v && updEv(e.id, { month: v })} /></Field>
            </div>
            <label className="check">
              <input type="checkbox" checked={e.confirmed} onChange={(ev) => updEv(e.id, { confirmed: ev.target.checked })} /> Confirmado
            </label>
            {e.kind === 'plr' && <span className="muted small"> Líquido: <Money v={plrNet(e.amount, tax).net} /></span>}
          </div>
        ))}
      </Card>

      <Card title="Benefícios fora do caixa" actions={
        <button className="btn small" onClick={() => set({ benefits: [...p.benefits, { id: uid(), name: '', monthlyValue: 0 }] })}>+ Adicionar</button>
      }>
        <p className="muted small">Registrados para referência; não entram no fluxo de caixa.</p>
        {p.benefits.map((b) => (
          <div className="inline" key={b.id}>
            <input className="input" placeholder="Nome" value={b.name} onChange={(e) => set({ benefits: p.benefits.map((x) => (x.id === b.id ? { ...x, name: e.target.value } : x)) })} />
            <MoneyInput value={b.monthlyValue} onChange={(v) => set({ benefits: p.benefits.map((x) => (x.id === b.id ? { ...x, monthlyValue: v ?? 0 } : x)) })} />
            <button className="icon" aria-label="Remover" onClick={() => set({ benefits: p.benefits.filter((x) => x.id !== b.id) })}>×</button>
          </div>
        ))}
      </Card>
    </Page>
  );
}

const round = (v: number) => Math.round(v * 100) / 100;

export function Toggle(props: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} />
      <span />
    </label>
  );
}
