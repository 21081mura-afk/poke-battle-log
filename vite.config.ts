import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages では https://<user>.github.io/poke-battle-log/ で配信する
export default defineConfig({
  base: '/poke-battle-log/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: '対戦ログ',
        short_name: '対戦ログ',
        lang: 'ja',
        display: 'standalone',
        background_color: '#1b1f2a',
        theme_color: '#1b1f2a',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,json}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        // ドット絵はShowdownから読み込み、端末にキャッシュする
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/play\.pokemonshowdown\.com\/sprites\//,
            handler: 'CacheFirst',
            options: { cacheName: 'sprites', expiration: { maxEntries: 600 } },
          },
        ],
      },
    }),
  ],
})
