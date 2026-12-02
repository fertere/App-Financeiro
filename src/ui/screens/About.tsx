import support from '../../rules/support.json';
import { SCHEMA_VERSION } from '../../core/schema';
import { Card, Page, toast } from '../components';
import { Icon } from '../icons';
import { isNative } from '../platform';

/** Sobre o app: privacidade, licença, código aberto e como apoiar (tudo opcional, nada trancado). */
export function About() {
  // No app instalado pela loja, pagamento por fora (Pix/links) pode violar a política do Google Play.
  const showExternal = !isNative;
  const hasSupport = support.pixKey || support.githubSponsors || support.otherUrl;
  return (
    <Page title="Sobre" back="#/mais">
      <Card title="Seus dados">
        <p>Tudo o que você lança fica <b>só neste aparelho</b>. O app não tem conta, servidor, anúncios nem rastreamento, e funciona sem internet.</p>
        <p className="muted small">Os dados só saem daqui quando você exporta um backup ou envia o resumo para o Claude.</p>
        <a className="link small" href={support.privacyUrl} target="_blank" rel="noopener">Política de privacidade</a>
      </Card>
      <Card title="Apoiar o projeto">
        <p>O app é gratuito e vai continuar sendo. Nada fica trancado atrás de pagamento.</p>
        <p className="muted small">{support.monthlyCostNote}</p>
        {showExternal && hasSupport ? (
          <div>
            {support.pixKey && (
              <button className="btn block with-icon" onClick={() => void navigator.clipboard?.writeText(support.pixKey).then(() => toast('Chave Pix copiada.'))}>
                <Icon name="coins" size={18} /> Copiar chave Pix
              </button>
            )}
            {support.githubSponsors && <a className="btn block" href={support.githubSponsors} target="_blank" rel="noopener">GitHub Sponsors</a>}
            {support.otherUrl && <a className="btn block" href={support.otherUrl} target="_blank" rel="noopener">Outras formas de apoiar</a>}
          </div>
        ) : (
          <p className="muted small">Quer ajudar? Conte para alguém que precisa se organizar, ou mande sugestões pelo projeto no GitHub.</p>
        )}
      </Card>
      <Card title="Código aberto">
        <p className="muted small">Licença GNU AGPL 3.0: qualquer pessoa pode usar, estudar e melhorar o código, desde que as versões modificadas também continuem abertas.</p>
        <a className="link small" href={support.sourceUrl} target="_blank" rel="noopener">Ver o código</a>
      </Card>
      <p className="muted small center">Versão {__APP_VERSION__} · esquema de dados v{SCHEMA_VERSION}</p>
    </Page>
  );
}
