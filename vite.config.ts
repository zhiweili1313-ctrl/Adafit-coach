import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'logo.svg'],
      manifest: {
        name: 'AdaFit Coach',
        short_name: 'AdaFit',
        description: '自适应 AI 私人健身教练',
        theme_color: '#eef0f2',
        background_color: '#eef0f2',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ],
  build: {
    // the exercise library JSON (~700 kB, loaded on demand) is data, not code
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        // libraries change less often than app code, so they stay cached across deploys
        // (recharts is left out: it is only reached through the lazy Progress page, so it splits off with it)
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          if (/node_modules\/@supabase\//.test(id)) return 'supabase'
        }
      }
    }
  }
})
