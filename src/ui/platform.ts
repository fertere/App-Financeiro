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

/** Ícones da barra de status do Android acompanham o tema (no APK; no navegador vale a meta theme-color). */
export async function applySystemBars(theme: 'light' | 'dark') {
  if (!isNative) return;
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light });
  } catch {
    /* plugin indisponível: mantém o padrão do sistema */
  }
}

/** Vibração curta de confirmação: Haptics no APK, navigator.vibrate no navegador (quando existe). */
export async function haptic(kind: 'light' | 'success' = 'light') {
  try {
    if (isNative) {
      const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics');
      if (kind === 'success') await Haptics.notification({ type: NotificationType.Success });
      else await Haptics.impact({ style: ImpactStyle.Light });
      return;
    }
    navigator.vibrate?.(kind === 'success' ? [12, 40, 12] : 10);
  } catch {
    /* sem vibração disponível */
  }
}

/**
 * Botão "voltar" do Android (só no APK). Sem listener, o Capacitor fecha o app direto.
 * Ordem: fecha a folha aberta → volta à tela/aba anterior do histórico → só sai do app no Início.
 * `closeOverlay` devolve true se havia algo aberto e foi fechado.
 */
export async function initBackButton(closeOverlay: () => boolean) {
  if (!isNative) return;
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', ({ canGoBack }) => {
    if (closeOverlay()) return;
    const route = location.hash.replace(/^#\/?/, '').split('/')[0];
    if (!route) return void App.exitApp();
    if (canGoBack) history.back();
    else location.hash = '#/';
  });
}
