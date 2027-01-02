import { cpSync } from 'node:fs'
import { join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@ui-sdk/vue', '@nuxt/test-utils/module', '@nuxtjs/i18n'],
  css: ['~/assets/css/main.css'],
  // A short fade between pages; the leave is quick so navigation never feels held back.
  app: {
    pageTransition: { name: 'page', mode: 'out-in' },
    // Installable to the home screen and drawn edge to edge, like a native app; safe-area insets keep content clear of the notch.
    head: {
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
        { name: 'apple-mobile-web-app-title', content: 'UnoFinance' }
      ],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }
      ]
    }
  },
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
  i18n: {
    locales: [
      { code: 'it', language: 'it-IT', name: 'Italiano', file: 'it.json' },
      { code: 'en', language: 'en-GB', name: 'English', file: 'en.json' }
    ],
    defaultLocale: 'it',
    strategy: 'no_prefix',
    detectBrowserLanguage: { useCookie: true, cookieKey: 'uf-locale', redirectOn: 'no prefix', alwaysRedirect: false, fallbackLocale: 'it' }
  },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true }
})
