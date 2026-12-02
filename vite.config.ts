import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// base './' permite publicar em qualquer subcaminho (ex.: GitHub Pages /app-financeiro/).
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Finanças',
        short_name: 'Finanças',
        description: 'Planejamento financeiro pessoal, 100% offline.',
        lang: 'pt-BR',
        theme_color: '#0f766e',
        background_color: '#0b1120',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        // Segurar o ícone da PWA instalada (Android/Chrome): atalho direto para lançar um gasto.
        // "Compartilhar → Finanças" (Android/Chrome com a PWA instalada): o texto cai na folha de lançamento.
        share_target: { action: './', method: 'GET', params: { title: 'titulo', text: 'texto' } },
        shortcuts: [{ name: 'Lançar gasto', short_name: 'Lançar', url: './#/lancar', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] }],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
    }),
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
