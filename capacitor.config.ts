import type { CapacitorConfig } from '@capacitor/cli';

// App nativo (Android) que embute o mesmo build web: `npm run build:android` gera dist/ sem service worker.
const config: CapacitorConfig = {
  appId: 'app.financas.pessoal',
  appName: 'Finanças',
  webDir: 'dist',
  android: { backgroundColor: '#0b1120' },
};

export default config;
