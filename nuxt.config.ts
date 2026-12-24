export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  telemetry: false,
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
      { code: 'id', language: 'id-ID', file: 'id.json' },
      { code: 'en', language: 'en-US', file: 'en.json' },
    ],
  },
})
