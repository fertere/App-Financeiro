import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './ui/App';
import { isNative } from './ui/platform';
import { initPrefs } from './ui/prefs';
import './ui/fonts.css';
import './ui/styles.css';

initPrefs();

// No APK os arquivos já vêm dentro do app: service worker só no navegador (PWA).
if (!isNative) registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
