import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  telemetry: false,
  nitro: {
    ...(process.env.KUDEV_NEON_BUILD === '1' && {
      preset: 'node-listener',
      entry: fileURLToPath(new URL('./scripts/neon-entry.mjs', import.meta.url)),
      serveStatic: true,
    }),
    vercel: { functions: { maxDuration: 60 } },
    externals: {
      traceInclude: ['@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff'],
    },
  },
  devtools: { enabled: false },
  typescript: { strict: true },
  modules: ['@nuxt/ui', '@nuxtjs/i18n', '@nuxt/eslint'],
  css: ['~/assets/main.css'],
  ui: { fonts: false, colorMode: false },
  icon: { provider: 'none' },
  i18n: {
    defaultLocale: 'id',
    strategy: 'no_prefix',
    detectBrowserLanguage: false,
    locales: [
      { code: 'id', language: 'id-ID' },
      { code: 'en', language: 'en-US' },
    ],
  },
})
