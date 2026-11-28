import { cpSync } from 'node:fs'
import { join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@ui-sdk/vue', '@nuxt/test-utils/module'],
  app: { head: { htmlAttrs: { 'data-theme': 'dark', 'data-accent': 'grafite' } } },
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
  runtimeConfig: {
    databaseUrl: '', // NUXT_DATABASE_URL
    betterAuthSecret: '', // NUXT_BETTER_AUTH_SECRET
    public: { baseURL: '' } // NUXT_PUBLIC_BASE_URL
  },
  hooks: {
    // The migrator needs a real folder: ship it next to .output/server/index.mjs.
    'nitro:build:public-assets': (nitro) => {
      cpSync('server/database/migrations', join(nitro.options.output.serverDir, 'migrations'), { recursive: true })
    }
  },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true }
})
