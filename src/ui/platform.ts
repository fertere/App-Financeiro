import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/** true quando roda dentro do APK (Capacitor); false no navegador/PWA. */
export const isNative = Capacitor.isNativePlatform();

/**
 * Entrega um arquivo de texto ao usuário.
 * - APK: grava no cache do app e abre o menu de compartilhar do Android (salvar no Drive, enviar etc.).
 *   O WebView não faz download de blob, por isso não dá para usar <a download> aqui.
 * - Navegador: download direto.
 * Retorna false se o usuário cancelou o compartilhamento.
 */
export async function deliverFile(name: string, text: string, mime: string, title: string): Promise<boolean> {
  if (isNative) {
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try {
      await Share.share({ title, files: [uri], dialogTitle: title });
      return true;
    } catch (e) {
      if (/cancel/i.test((e as Error).message ?? '')) return false;
      throw e;
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
  return true;
}
