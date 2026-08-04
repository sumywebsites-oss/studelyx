import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { rmSync } from 'node:fs'
import { resolve } from 'node:path'

export default defineConfig(({ mode }) => ({
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:4178',
    },
  },
  plugins: [react(), tailwindcss(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['studyflow-logo.png'],
    manifest: {
      name: 'StudyFlow — навчання поруч',
      short_name: 'StudyFlow',
      description: 'Особистий навчальний простір для учнів 1–11 класів',
      theme_color: '#172134',
      background_color: '#172134',
      display: 'standalone',
      start_url: '/',
      lang: 'uk',
      icons: [
        { src: '/studyflow-logo.png', sizes: '1280x1280', type: 'image/png', purpose: 'any' },
        { src: '/studyflow-logo.png', sizes: '1280x1280', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      importScripts: ['push-sw.js'],
      globPatterns: ['**/*.{js,mjs,css,html,ico,png,jpg,jpeg,webp,woff,woff2,ttf}'],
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
    name: 'studyflow-play-lite-assets',
    apply: 'build',
    closeBundle() {
      if (mode === 'play' || mode === 'cloud' || mode === 'windows') rmSync(resolve(import.meta.dirname, 'dist', 'textbooks'), { recursive: true, force: true })
    },
  }],
}))
