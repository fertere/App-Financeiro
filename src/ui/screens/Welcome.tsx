import { emptyData } from '../../core/defaults';
import { replaceAll } from '../../db/db';
import { sampleData } from '../../sample/sample';

export function Welcome() {
  return (
    <main className="page welcome">
      <h1>Finanças</h1>
      <p>Planejamento do mês e do ano, direto no celular. Tudo fica salvo só neste aparelho, sem conta e sem internet.</p>
      <button className="btn primary block" onClick={() => replaceAll(sampleData())}>Começar com dados de exemplo</button>
      <button className="btn block" onClick={() => replaceAll(emptyData())}>Começar do zero</button>
      <p className="muted small">Dá para trocar depois em Configurações. Já tem um backup? Comece do zero e restaure em Configurações → Backup.</p>
    </main>
  );
}
