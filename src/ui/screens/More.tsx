import { Page } from '../components';
import { Icon, type IconName } from '../icons';
import { ShareButton } from './Share';

const LINKS: [string, string, string, IconName][] = [
  ['#/gastos', 'Gastos variáveis', 'Histórico de lançamentos por mês', 'receipt'],
  ['#/agenda', 'Calendário', 'Vencimentos de fixos, parcelas e recorrentes', 'calendar'],
  ['#/acerto', 'Acerto de contas', 'Gastos divididos: quem deve a quem', 'users'],
  ['#/metas', 'Metas', 'Quanto juntar até quando, com o Guardar do plano', 'coins'],
  ['#/indicadores', 'Indicadores', 'Taxa de poupança, % da renda, inflação pessoal e vazamentos', 'chart'],
  ['#/patrimonio', 'Patrimônio', 'O que você tem − o que deve, com evolução', 'coins'],
  ['#/importar', 'Importar extrato', 'OFX ou CSV do banco, com categoria automática', 'receipt'],
  ['#/perfil', 'Perfil e renda', 'Salário, descontos, rendas extras e eventuais', 'user'],
  ['#/fixos', 'Custos fixos', 'Valores, tetos e divisão', 'repeat'],
  ['#/dividas', 'Dívidas parceladas', 'Parcelas e pagamentos', 'card'],
  ['#/config', 'Configurações', 'Tema, INSS, IR, cenários, alertas e backup', 'settings'],
  ['#/sobre', 'Sobre e apoiar', 'Privacidade, código aberto e como ajudar', 'info'],
];

export function More() {
  return (
    <Page title="Mais">
      <nav className="menu">
        {LINKS.map(([href, title, sub, icon]) => (
          <a key={href} href={href}>
            <span className="menu-ico"><Icon name={icon} /></span>
            <span className="grow">
              <strong>{title}</strong>
              <small className="muted">{sub}</small>
            </span>
            <Icon name="chevronRight" size={18} className="muted" />
          </a>
        ))}
      </nav>
      <ShareButton />
      <p className="muted small center">Versão {__APP_VERSION__}</p>
    </Page>
  );
}
