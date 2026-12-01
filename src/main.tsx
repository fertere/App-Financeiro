import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './ui/App';
import { initBackButton, isNative } from './ui/platform';
import { closeQuickAdd, isQuickAddOpen } from './ui/QuickAdd';
import { initRipple } from './ui/fx';
import { initPrefs } from './ui/prefs';
import './ui/fonts.css';
import './ui/styles.css';

initPrefs();
initRipple();
void initBackButton(() => {
  if (!isQuickAddOpen()) return false;
  closeQuickAdd();
  return true;
});

// No APK os arquivos já vêm dentro do app: service worker só no navegador (PWA).
if (!isNative) registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
