// @ts-check
import vueI18n from '@intlify/eslint-plugin-vue-i18n'
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  // UI copy goes through i18n keys: raw text in a template fails the lint.
  files: ['app/**/*.vue'],
  plugins: { '@intlify/vue-i18n': vueI18n },
  rules: { '@intlify/vue-i18n/no-raw-text': ['error', { ignorePattern: '^[-#:()&/|·›…\\s\\d]+$', ignoreNodes: ['kbd'], attributes: { '/.+/': ['aria-label', 'title', 'placeholder', 'alt'] } }] }
})
