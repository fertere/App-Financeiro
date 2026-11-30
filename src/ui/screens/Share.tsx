import { exportProvider } from '../../core/export';
import { todayKey } from '../../core/months';
import { toast, useData } from '../components';
import { Icon } from '../icons';
import { deliverFile, isNative } from '../platform';

/** "Enviar para o Claude": gera o Markdown e abre o compartilhar do celular (ou copia). */
export function useShare(): () => Promise<void> {
  const data = useData();
  return async function share() {
    const r = await exportProvider.run(data, todayKey());
    const text = r.markdown;
    const name = `ESTADO-ATUAL-${todayKey()}.md`;
    if (isNative) {
      // APK: menu de compartilhar nativo com o .md anexado (o WebView não tem navigator.share).
      try {
        await deliverFile(name, text, 'text/markdown', 'Estado atual');
      } catch (e) {
        alert((e as Error).message);
      }
      return;
    }
    const file = new File([text], name, { type: 'text/markdown' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Estado atual', text });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: 'Estado atual', text });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast('Copiado para a área de transferência.');
    } catch {
      await deliverFile(name, text, 'text/markdown', 'Estado atual');
      toast('Arquivo .md baixado.');
    }
  };
}

export function ShareButton() {
  const share = useShare();
  return (
    <button className="btn block with-icon" onClick={share}>
      <Icon name="send" size={18} /> Enviar para o Claude
    </button>
  );
}
