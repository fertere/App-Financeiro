import { useRef, useState } from 'react';
import { uid } from '../../core/defaults';
import { buildPreview, candidatesToExpenses, parseStatement, suggestKeyword, type ImportCandidate, type ImportPreview } from '../../core/importer';
import { fold } from '../../core/search';
import { putExpenses, saveSettings } from '../../db/actions';
import { db } from '../../db/db';
import { Card, Page, toast, useBRL, useData } from '../components';
import { Icon } from '../icons';
import { haptic } from '../platform';

/** Importar extrato OFX/CSV: prévia com categoria sugerida, duplicados desmarcados, e "lembrar" a categoria. */
export function Import() {
  const data = useData();
  const fmt = useBRL();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [list, setList] = useState<ImportCandidate[]>([]);
  const cats = [...new Set([...data.settings.categories, 'Outros'])];

  async function load(f: File) {
    try {
      const text = await f.text();
      const rows = parseStatement(f.name, text);
      if (!rows.length) return toast('Não achei lançamentos neste arquivo. Use OFX ou CSV do banco.');
      const p = buildPreview(rows, data.expenses, data.settings.categoryRules, cats.includes('Outros') ? 'Outros' : cats[0]);
      setName(f.name);
      setPreview(p);
      setList(p.candidates);
    } catch (e) {
      toast((e as Error).message);
    }
  }

  function setCat(c: ImportCandidate, category: string) {
    // Mesma descrição base → mesma categoria nos outros itens da prévia.
    const k = suggestKeyword(c.row.description);
    setList(list.map((x) => (x.key === c.key || fold(x.row.description).includes(k) ? { ...x, category } : x)));
  }

  async function remember(c: ImportCandidate) {
    const keyword = suggestKeyword(c.row.description);
    const rules = [{ keyword, category: c.category }, ...data.settings.categoryRules.filter((r) => fold(r.keyword) !== keyword)];
    await saveSettings({ ...data.settings, categoryRules: rules });
    toast(`Regra salva: "${keyword}" → ${c.category}.`);
  }

  async function doImport() {
    const exps = candidatesToExpenses(list, uid, new Date().toISOString());
    if (!exps.length) return toast('Nada marcado para importar.');
    await putExpenses(exps);
    void haptic('success');
    toast(`${exps.length} gasto(s) importado(s).`, () => void db.expenses.bulkDelete(exps.map((e) => e.id)));
    setPreview(null);
    setList([]);
    location.hash = '#/gastos';
  }

  const selected = list.filter((c) => c.selected);
  const total = selected.reduce((a, c) => a + Math.abs(c.row.amount), 0);

  return (
    <Page title="Importar extrato" back="#/gastos">
      <Card>
        <p className="muted small">
          Baixe o extrato no app ou site do banco em <b>OFX</b> (melhor) ou <b>CSV</b> e escolha o arquivo. Só as saídas viram gastos; o app sugere a categoria por palavras-chave e
          desmarca o que já foi lançado.
        </p>
        <button className="btn primary block with-icon" onClick={() => fileRef.current?.click()}>
          <Icon name="plus" size={20} /> Escolher arquivo
        </button>
        <input ref={fileRef} type="file" accept=".ofx,.csv,.txt,text/csv,application/x-ofx,*/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ''; }} />
      </Card>

      {preview && (
        <>
          <div className="result-head">
            <span>{name}: {list.length} saída(s), {list.filter((c) => c.duplicate).length} já lançada(s)</span>
          </div>
          {preview.creditsCount > 0 && (
            <p className="muted small">{preview.creditsCount} entrada(s) no arquivo somando {fmt(preview.creditsTotal)} (não viram gasto; use para conferir o fechamento do mês).</p>
          )}
          <Card>
            <ul className="tx import-list">
              {list.map((c) => (
                <li key={c.key} className={c.duplicate ? 'dup' : ''}>
                  <input type="checkbox" checked={c.selected} onChange={(e) => setList(list.map((x) => (x.key === c.key ? { ...x, selected: e.target.checked } : x)))} aria-label={`Importar ${c.row.description}`} />
                  <div className="grow">
                    <b>{c.row.description}</b>
                    <small className="muted">
                      {c.row.date.split('-').reverse().join('/')}
                      {c.duplicate && ' · já lançado'}
                    </small>
                    <div className="inline">
                      <select className="input small-select" value={c.category} onChange={(e) => setCat(c, e.target.value)} aria-label="Categoria">
                        {cats.map((x) => <option key={x}>{x}</option>)}
                      </select>
                      <button className="link small" onClick={() => remember(c)} title="Usar esta categoria sempre para esta descrição">Lembrar</button>
                    </div>
                  </div>
                  <span className="num">{fmt(Math.abs(c.row.amount))}</span>
                </li>
              ))}
            </ul>
          </Card>
          <button className="btn primary block" disabled={!selected.length} onClick={doImport}>
            Importar {selected.length} ({fmt(total)})
          </button>
        </>
      )}
    </Page>
  );
}
