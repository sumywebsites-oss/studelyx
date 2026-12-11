import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'
import { cp } from 'node:fs/promises'

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'admin-preview-assets',
    async writeBundle() {
      const root = resolve(import.meta.dirname, '..')
      for (const name of ['studelyx-logo.png', 'favicon.png', 'fonts', 'icons', 'sounds']) {
        await cp(resolve(root, 'public', name), resolve(root, 'dist-admin', name), {recursive: true})
      }
    },
  }],
  base: './',
  publicDir: false,
  server: { host: 'localhost', port: 4186, strictPort: true },
  preview: { host: 'localhost', port: 4186, strictPort: true },
  build: { outDir: 'dist-admin', rollupOptions: { input: resolve(import.meta.dirname, 'index.html') } },
})
