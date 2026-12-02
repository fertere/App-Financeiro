import { useRef, useState } from 'react';
import { ALERT_RULES } from '../../core/alerts';
import { DEFAULT_TAX, uid } from '../../core/defaults';
import { DEFAULT_CATEGORY_RULES } from '../../core/importer';
import { todayKey } from '../../core/months';
import { makeBackup, parseBackup, SCHEMA_VERSION } from '../../core/schema';
import { decryptBackup, encryptBackup, isEncryptedBackup } from '../../core/backupCrypto';
import type { Settings as S, TaxParams } from '../../core/types';
import { deleteScenario, putScenario, saveProfile, saveSettings } from '../../db/actions';
import { replaceAll, wipe } from '../../db/db';
import { sampleData } from '../../sample/sample';
import { Card, Field, MoneyInput, Page, toast, useData } from '../components';
import { deliverFile, isNative } from '../platform';
import { Toggle } from './Profile';
import { Icon } from '../icons';
import { ACCENTS, setPrefs, THEME_LABEL, usePrefs } from '../prefs';
import { circularTransition } from '../fx';
import { AutoBackupCard, RemindersCard, SecurityCard } from './DeviceSettings';

const pctIn = (v: number) => Math.round(v * 10000) / 100;

export function Settings() {
  const data = useData();
  const prefs = usePrefs();
  const s = data.settings;
  const set = (patch: Partial<S>) => saveSettings({ ...s, ...patch });
  const setTax = (patch: Partial<TaxParams>) => set({ tax: { ...s.tax, ...patch } });
  const fileRef = useRef<HTMLInputElement>(null);
  const [newCat, setNewCat] = useState('');
  const [ruleKw, setRuleKw] = useState('');
  const [ruleCat, setRuleCat] = useState(s.categories[0] ?? '');

  async function downloadBackup() {
    const plain = JSON.stringify(makeBackup(data, __APP_VERSION__), null, 2);
    try {
      const json = prefs.backupPassword ? await encryptBackup(plain, prefs.backupPassword) : plain;
      await deliverFile(`financas-backup-${todayKey()}.json`, json, 'application/json', 'Backup do Finanças');
    } catch (e) {
      alert((e as Error).message);
    }
  }

  async function restore(file: File) {
    try {
      let text = await file.text();
      if (isEncryptedBackup(text)) {
        const pw = prompt('Este backup tem senha. Digite a senha:');
        if (!pw) return;
        text = await decryptBackup(text, pw);
      }
      const d = parseBackup(text);
      if (!confirm('Restaurar este backup? Os dados atuais serão substituídos.')) return;
      await replaceAll(d);
      toast('Backup restaurado.');
    } catch (e) {
      alert((e as Error).message);
    }
  }

  return (
    <Page title="Configurações" back>
      <Card title="Aparência">
        <div className="segmented" role="radiogroup" aria-label="Tema">
          {(['system', 'light', 'dark'] as const).map((t) => (
            <button key={t} role="radio" aria-checked={prefs.theme === t} className={prefs.theme === t ? 'on' : ''} onClick={(e) => circularTransition(e.clientX, e.clientY, () => setPrefs({ theme: t }))}>
              <Icon name={t === 'system' ? 'phone' : t === 'light' ? 'sun' : 'moon'} size={18} /> {THEME_LABEL[t]}
            </button>
          ))}
        </div>
        <div className="field-label accent-label">Cor de destaque</div>
        <div className="swatches" role="radiogroup" aria-label="Cor de destaque">
          {ACCENTS.map(([a, label]) => (
            <button
              key={a}
              role="radio"
              aria-checked={prefs.accent === a}
              aria-label={label}
              title={label}
              className={`swatch sw-${a} ${prefs.accent === a ? 'on' : ''}`}
              onClick={(e) => circularTransition(e.clientX, e.clientY, () => setPrefs({ accent: a }))}
            >
              {prefs.accent === a && <Icon name="check" size={18} />}
            </button>
          ))}
        </div>
        <div className="row">
          <span>
            Esconder valores
            <small className="muted"> nas telas de resumo (também pelo olho no Início)</small>
          </span>
          <Toggle checked={prefs.hideValues} onChange={(v) => setPrefs({ hideValues: v })} />
        </div>
        <p className="muted small">Preferências deste aparelho: não entram no backup.</p>
      </Card>

      <SecurityCard />
      <RemindersCard />
      <AutoBackupCard />

      <Card title="INSS (progressivo)" actions={<button className="btn small" onClick={() => setTax({ inss: structuredClone(DEFAULT_TAX.inss) })}>Padrão {DEFAULT_TAX.year}</button>}>
        {s.tax.inss.map((b, i) => (
          <div className="grid2" key={i}>
            <Field label={`Faixa ${i + 1}: até`}>
              <MoneyInput value={b.upTo} onChange={(v) => setTax({ inss: s.tax.inss.map((x, j) => (j === i ? { ...x, upTo: v } : x)) })} />
            </Field>
            <Field label="Alíquota (%)">
              <MoneyInput value={pctIn(b.rate)} onChange={(v) => setTax({ inss: s.tax.inss.map((x, j) => (j === i ? { ...x, rate: (v ?? 0) / 100 } : x)) })} />
            </Field>
          </div>
        ))}
        <p className="muted small">A última faixa é o teto de contribuição.</p>
      </Card>

      <Card title="Imposto de renda">
        <Field label="Isento até (renda mensal)">
          <MoneyInput value={s.tax.irExemptUpTo} onChange={(v) => setTax({ irExemptUpTo: v ?? 0 })} />
        </Field>
        <Field label="Redução parcial até" hint="Entre a isenção e este valor, o IR tem redução de transição.">
          <MoneyInput value={s.tax.irReducerUpTo} onChange={(v) => setTax({ irReducerUpTo: v ?? 0 })} />
        </Field>
        <button className="btn small" onClick={() => setTax({ ...structuredClone(DEFAULT_TAX), inss: s.tax.inss })}>Restaurar IR padrão {DEFAULT_TAX.year}</button>
      </Card>

      <Card title="Saldo e rendimento">
        <Field label="Taxa de rendimento de referência (% ao mês)" hint="Só para projetar o saldo guardado. Valor educativo, não é recomendação.">
          <MoneyInput value={pctIn(s.referenceYieldMonthly)} onChange={(v) => set({ referenceYieldMonthly: (v ?? 0) / 100 })} />
        </Field>
        <Field label="Saldo guardado inicial" hint="Usado até o primeiro fechamento.">
          <MoneyInput value={s.initialSavedBalance} onChange={(v) => set({ initialSavedBalance: v ?? 0 })} />
        </Field>
      </Card>

      <Card title="Categorias e orçamento variável">
        <p className="muted small">Orçamento mensal de cada categoria. Aparece como barra em Gastos e avisa ao chegar no limite do alerta "Orçamento da categoria".</p>
        {s.categories.map((c) => (
          <div className="inline" key={c}>
            <span className="grow">{c}</span>
            <MoneyInput value={s.variableBudgets[c] ?? 0} onChange={(v) => set({ variableBudgets: { ...s.variableBudgets, [c]: v ?? 0 } })} />
            <button className="icon" aria-label={`Remover ${c}`} onClick={() => confirm(`Remover a categoria ${c}? Lançamentos antigos continuam.`) && set({ categories: s.categories.filter((x) => x !== c) })}>×</button>
          </div>
        ))}
        <div className="inline">
          <input className="input" placeholder="Nova categoria" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
          <button className="btn small" onClick={() => { const c = newCat.trim(); if (c && !s.categories.includes(c)) set({ categories: [...s.categories, c] }); setNewCat(''); }}>Adicionar</button>
        </div>
      </Card>

      <Card title="Regras de categoria" actions={<span className="muted small">importação e texto</span>}>
        <p className="muted small">Se a descrição contém a palavra, o gasto vai para a categoria. As suas valem antes das {DEFAULT_CATEGORY_RULES.length} regras padrão.</p>
        {s.categoryRules.map((r, i) => (
          <div className="inline" key={`${r.keyword}-${i}`}>
            <span className="grow">“{r.keyword}” → {r.category}</span>
            <button className="icon" aria-label={`Remover regra ${r.keyword}`} onClick={() => set({ categoryRules: s.categoryRules.filter((_, j) => j !== i) })}>×</button>
          </div>
        ))}
        <div className="inline">
          <input className="input" placeholder="Palavra (ex.: smartfit)" value={ruleKw} onChange={(e) => setRuleKw(e.target.value)} />
          <select className="input narrow" value={ruleCat} onChange={(e) => setRuleCat(e.target.value)} aria-label="Categoria da regra">
            {s.categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <button className="btn small" onClick={() => { const k = ruleKw.trim().toLowerCase(); if (k) set({ categoryRules: [{ keyword: k, category: ruleCat || s.categories[0] }, ...s.categoryRules] }); setRuleKw(''); }}>Adicionar</button>
        </div>
      </Card>

      <Card title="Cenários" actions={
        <button className="btn small" onClick={() => putScenario({ id: uid(), name: 'Novo cenário', applySplits: true, include13th: true, includePlr: true, includeOtherEventual: true })}>+ Cenário</button>
      }>
        {data.scenarios.map((sc) => (
          <div className="item" key={sc.id}>
            <div className="inline">
              <input className="input" value={sc.name} onChange={(e) => putScenario({ ...sc, name: e.target.value })} />
              {data.scenarios.length > 1 && sc.id !== s.activeScenarioId && (
                <button className="icon" aria-label="Remover" onClick={() => confirm(`Remover ${sc.name}?`) && deleteScenario(sc.id)}>×</button>
              )}
            </div>
            <div className="checks">
              {([['applySplits', 'Aplica divisão dos fixos'], ['include13th', '13º'], ['includePlr', 'PLR'], ['includeOtherEventual', 'Férias/outros']] as const).map(([k, label]) => (
                <label className="check" key={k}>
                  <input type="checkbox" checked={sc[k]} onChange={(e) => putScenario({ ...sc, [k]: e.target.checked })} /> {label}
                </label>
              ))}
            </div>
            <label className="check">
              <input type="radio" name="active" checked={sc.id === s.activeScenarioId} onChange={() => set({ activeScenarioId: sc.id })} /> Cenário ativo (Início e fechamento)
            </label>
          </div>
        ))}
      </Card>

      <Card title="Alertas">
        {ALERT_RULES.map((r) => {
          const cfg = s.alerts[r.id] ?? { enabled: r.enabled, threshold: r.threshold };
          return (
            <div className="inline" key={r.id}>
              <span className="grow">{r.title}</span>
              {r.threshold !== undefined &&
                (r.threshold <= 1 ? (
                  // Limite em fração (ex.: 0,8): editado em %.
                  <span className="inline pct-in">
                    <MoneyInput value={pctIn(cfg.threshold ?? r.threshold)} onChange={(v) => set({ alerts: { ...s.alerts, [r.id]: { ...cfg, threshold: v == null ? r.threshold : v / 100 } } })} />
                    <span className="muted">%</span>
                  </span>
                ) : (
                  <MoneyInput value={cfg.threshold ?? r.threshold} onChange={(v) => set({ alerts: { ...s.alerts, [r.id]: { ...cfg, threshold: v ?? r.threshold } } })} />
                ))}
              <Toggle checked={cfg.enabled} onChange={(v) => set({ alerts: { ...s.alerts, [r.id]: { ...cfg, enabled: v } } })} />
            </div>
          );
        })}
      </Card>

      <Card title="Para a análise (exportação)">
        <Field label="A confirmar (um por linha)">
          <textarea className="input" rows={3} value={data.profile.toConfirm.join('\n')} onChange={(e) => saveProfile({ ...data.profile, toConfirm: e.target.value.split('\n').filter((x, i, a) => x.trim() || i === a.length - 1) })} />
        </Field>
        <Field label="Decisões tomadas (uma por linha)">
          <textarea className="input" rows={3} value={data.profile.decisions.join('\n')} onChange={(e) => saveProfile({ ...data.profile, decisions: e.target.value.split('\n').filter((x, i, a) => x.trim() || i === a.length - 1) })} />
        </Field>
      </Card>

      <Card title="Backup">
        <Field label="Senha do backup (opcional)" hint="Com senha, o arquivo exportado e o backup automático ficam cifrados (AES-256). Sem a senha não há como abrir: guarde-a bem.">
          <input className="input" type="password" autoComplete="new-password" placeholder="Sem senha" value={prefs.backupPassword ?? ''} onChange={(e) => setPrefs({ backupPassword: e.target.value || null })} />
        </Field>
        <button className="btn block" onClick={downloadBackup}>Exportar backup (.json){prefs.backupPassword ? ' com senha' : ''}</button>
        <button className="btn block" onClick={() => fileRef.current?.click()}>Restaurar backup</button>
        <input ref={fileRef} type="file" accept={isNative ? '*/*' : 'application/json,.json'} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) restore(f); e.target.value = ''; }} />
        <button className="btn block danger-text" onClick={async () => { if (confirm('Substituir tudo pelos dados de exemplo?')) await replaceAll(sampleData()); }}>Carregar dados de exemplo</button>
        <button className="btn block danger-text" onClick={async () => { if (confirm('Apagar TODOS os dados deste aparelho? Faça um backup antes.')) await wipe(); }}>Apagar tudo</button>
        <p className="muted small">Versão {__APP_VERSION__} · esquema de dados v{SCHEMA_VERSION}. Os dados ficam só neste aparelho.</p>
      </Card>
    </Page>
  );
}
