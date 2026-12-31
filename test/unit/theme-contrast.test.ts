import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACCENTS, ACCENT_TOKENS, CATEGORY_HUES, HUE_TOKENS, THEMES, TOKENS } from '../../shared/theme'

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

describe('theme contrast', () => {
  it('contrast() matches known WCAG values', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1)
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })

  for (const theme of THEMES) {
    const t = TOKENS[theme]
    it(`${theme}: text roles are readable`, () => {
      expect(contrast(t.text!, t.bg!)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.muted!, t.bg!)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.faint!, t.panel!)).toBeGreaterThanOrEqual(4.5)
    })
    it(`${theme}: status colors on panel`, () => {
      for (const k of ['pos', 'neg', 'warn']) {
        expect(contrast(t[k]!, t.panel!), k).toBeGreaterThanOrEqual(3)
      }
    })
    for (const accent of ACCENTS) {
      it(`${theme}/${accent}: on-acc on acc`, () => {
        const { acc, onAcc } = ACCENT_TOKENS[accent][theme]
        expect(contrast(onAcc, acc)).toBeGreaterThanOrEqual(4.5)
        expect(contrast(acc, t.bg!), 'acc on bg').toBeGreaterThanOrEqual(3)
        expect(contrast(acc, t.panel!), 'acc on panel').toBeGreaterThanOrEqual(3)
      })
    }
    for (const hue of CATEGORY_HUES) {
      it(`${theme}/${hue}: category text on its fill and on panel`, () => {
        const { fg, bg } = HUE_TOKENS[hue][theme]
        expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5)
        expect(contrast(fg, t.panel!), 'fg on panel').toBeGreaterThanOrEqual(4.5)
      })
    }
  }
})

describe('tokens.css', () => {
  const css = readFileSync(new URL('../../app/assets/css/tokens.css', import.meta.url), 'utf8')
  for (const theme of THEMES) {
    it(`declares every ${theme} token`, () => {
      const block = css.match(new RegExp(`\\[data-theme=${theme}\\]\\s*\\{([^}]*)\\}`))?.[1] ?? ''
      for (const [key, value] of Object.entries(TOKENS[theme])) {
        expect(block, key).toContain(`--${key}:${value}`)
      }
    })
  }
  it('declares every accent', () => {
    for (const theme of THEMES) {
      for (const accent of ACCENTS) {
        const { acc, onAcc } = ACCENT_TOKENS[accent][theme]
        expect(css).toContain(`[data-theme=${theme}][data-accent=${accent}]{--acc:${acc};--on-acc:${onAcc};`)
      }
    }
  })
  it('declares every category hue', () => {
    for (const theme of THEMES) {
      for (const hue of CATEGORY_HUES) {
        const { fg, bg } = HUE_TOKENS[hue][theme]
        expect(css).toContain(`[data-theme=${theme}] [data-hue=${hue}]{--hue-fg:${fg};--hue-bg:${bg}}`)
      }
    }
  })
})
