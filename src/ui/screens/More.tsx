import { Page } from '../components';
import { ShareButton } from './Share';

const LINKS = [
  ['#/perfil', 'Perfil e renda', 'Salário, descontos, rendas extras e eventuais'],
  ['#/fixos', 'Custos fixos', 'Valores, tetos e divisão'],
  ['#/dividas', 'Dívidas parceladas', 'Parcelas e pagamentos'],
  ['#/config', 'Configurações', 'INSS, IR, cenários, alertas e backup'],
];

export function More() {
  return (
    <Page title="Mais">
      <nav className="menu">
        {LINKS.map(([href, title, sub]) => (
          <a key={href} href={href}>
            <strong>{title}</strong>
            <small className="muted">{sub}</small>
          </a>
        ))}
      </nav>
      <ShareButton />
    </Page>
  );
}
