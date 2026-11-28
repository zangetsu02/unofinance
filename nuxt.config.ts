import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@ui-sdk/vue', '@nuxt/test-utils/module'],
  app: { head: { htmlAttrs: { 'data-theme': 'dark', 'data-accent': 'grafite' } } },
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
  runtimeConfig: { databaseUrl: '' }, // NUXT_DATABASE_URL
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true }
})
