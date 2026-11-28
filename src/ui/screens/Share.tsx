import { exportProvider } from '../../core/export';
import { todayKey } from '../../core/months';
import { toast, useData } from '../components';

/** "Enviar para o Claude": gera o Markdown e abre o compartilhar do celular (ou copia). */
export function ShareButton() {
  const data = useData();
  async function share() {
    const r = await exportProvider.run(data, todayKey());
    const text = r.markdown;
    const file = new File([text], `ESTADO-ATUAL-${todayKey()}.md`, { type: 'text/markdown' });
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
      const blob = URL.createObjectURL(file);
      const a = Object.assign(document.createElement('a'), { href: blob, download: file.name });
      a.click();
      URL.revokeObjectURL(blob);
      toast('Arquivo .md baixado.');
    }
  }
  return (
    <button className="btn block" onClick={share}>
      Enviar para o Claude
    </button>
  );
}
