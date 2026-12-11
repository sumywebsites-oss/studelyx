import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { existsSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { pdfjsAssets } from './server/pdfjsAssets.mjs'

export default defineConfig(({ mode }) => ({
  define: existsSync(resolve(import.meta.dirname, 'public/textbooks/8-klas-algebra-ister-2025.pdf'))
    ? {} : { 'import.meta.env.VITE_BUNDLED_BOOKS_AVAILABLE': JSON.stringify('false') },
  resolve: { alias: mode === 'android' || mode === 'play'
    ? [{ find: './routes/DesktopRoutes', replacement: resolve(import.meta.dirname, 'src/routes/MobileRoutes.tsx') }]
    : [] },
  // MapLibre creates its worker at runtime. Keeping it out of Vite's dev
  // dependency pre-bundle prevents a stale maplibre-gl-worker.mjs reference.
  optimizeDeps: { entries:['index.html'], exclude: ['maplibre-gl'] },
  server: {
    port: 5173,
    strictPort: true,
    // Generated desktop binaries must not be watched while the packager is
    // renaming them; Windows otherwise locks the build and stops the dev server.
    watch: { ignored: ['**/preview-windows-stage5/**', '**/release-windows*/**', '**/tests/artifacts/**', '**/electron/native/*.TMP', '**/electron/native/*.exe'] },
    proxy: {
      '/api': 'http://127.0.0.1:4178',
    },
  },
  plugins: [react(), tailwindcss(), pdfjsAssets(), VitePWA({
    disable: mode === 'windows',
    registerType: 'autoUpdate',
    includeAssets: ['studelyx-logo.png'],
    manifest: {
      name: 'Studelyx — навчання поруч',
      short_name: 'Studelyx',
      description: 'Особистий навчальний простір для учнів 1–11 класів',
      theme_color: '#172134',
      background_color: '#172134',
      display: 'standalone',
      start_url: '/',
      lang: 'uk',
      icons: [
        { src: '/studelyx-logo.png', sizes: '1280x1280', type: 'image/png', purpose: 'any' },
        { src: '/studelyx-logo.png', sizes: '1280x1280', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      importScripts: ['push-sw.js'],
      globPatterns: ['**/*.{js,mjs,css,html,ico,png,jpg,jpeg,webp,woff,woff2,ttf,wasm,icc,bcmap,pfb,otf}', 'audio/games/**/*.{wav,ogg}'],
      globIgnores: ['**/TeamsMeetingPage-*.js'],
      navigateFallback: 'index.html',
      cleanupOutdatedCaches: true,
      runtimeCaching: [{
        urlPattern: ({ url }) => url.pathname.includes('/textbooks/') && url.pathname.endsWith('.pdf'),
        handler: 'CacheFirst',
        options: {
          cacheName: 'study8-textbooks-v3',
          cacheableResponse: { statuses: [0, 200] },
          expiration: { maxEntries: 18, maxAgeSeconds: 60 * 60 * 24 * 365 },
          rangeRequests: true,
        },
      }],
    },
  }), {
    name: 'studelyx-play-lite-assets',
    apply: 'build',
    closeBundle() {
      if (mode === 'play' || mode === 'cloud' || mode === 'windows') rmSync(resolve(import.meta.dirname, 'dist', 'textbooks'), { recursive: true, force: true })
    },
  }],
}))
