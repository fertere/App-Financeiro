import { emptyData } from '../../core/defaults';
import { replaceAll } from '../../db/db';
import { sampleData } from '../../sample/sample';
import { Icon, type IconName } from '../icons';

const POINTS: [IconName, string][] = [
  ['calendarCheck', 'Feche o mês: previsto × realizado'],
  ['chart', 'Veja o ano inteiro em cenários'],
  ['send', 'Exporte tudo para analisar no Claude'],
];

export function Welcome() {
  return (
    <main className="page welcome screen dir-fwd">
      <div className="welcome-logo" aria-hidden="true">
        <Icon name="wallet" size={40} />
      </div>
      <h1>Finanças</h1>
      <p className="welcome-lead">Planejamento do mês e do ano, direto no celular. Tudo fica salvo só neste aparelho, sem conta e sem internet.</p>
      <ul className="welcome-points">
        {POINTS.map(([icon, text]) => (
          <li key={text}>
            <span className="menu-ico"><Icon name={icon} size={20} /></span>
            {text}
          </li>
        ))}
      </ul>
      <button className="btn primary block" onClick={() => replaceAll(sampleData())}>Começar com dados de exemplo</button>
      <button className="btn block" onClick={() => replaceAll(emptyData())}>Começar do zero</button>
      <p className="muted small center">Dá para trocar depois em Configurações. Já tem um backup? Comece do zero e restaure em Configurações → Backup.</p>
    </main>
  );
}
