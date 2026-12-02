import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './ui/App';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { initBackButton, isNative } from './ui/platform';
import { closeQuickAdd, isQuickAddOpen, openQuickAdd, openQuickAddWithText } from './ui/QuickAdd';
import { initLock } from './ui/Lock';
import { initDeepLinks, initNotificationTaps } from './ui/native';
import { initRipple } from './ui/fx';
import { initPrefs } from './ui/prefs';
import './ui/fonts.css';
import './ui/styles.css';

initPrefs();
initRipple();
initLock();
void initNotificationTaps();
void initDeepLinks(openQuickAdd, openQuickAddWithText);
void initBackButton(() => {
  if (!isQuickAddOpen()) return false;
  closeQuickAdd();
  return true;
});

// No APK os arquivos já vêm dentro do app: service worker só no navegador (PWA).
if (!isNative) registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
