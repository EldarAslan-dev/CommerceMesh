import { describe, expect, it } from 'vitest'

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const num = Number.parseInt(clean, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

function relativeLuminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(fg: string, bg: string) {
  const l1 = relativeLuminance(fg)
  const l2 = relativeLuminance(bg)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

const lightTextPairs: Array<[string, string, string]> = [
  ['Obsidian text on Ivory canvas', '#071A12', '#F8FCEF'],
  ['Obsidian text on White card', '#071A12', '#FFFFFF'],
  ['Muted text on Ivory canvas', '#365040', '#F8FCEF'],
  ['Muted text on Soft surface', '#365040', '#EEF5E5'],
  ['Muted text on White card', '#365040', '#FFFFFF'],
  ['White ink on Emerald primary', '#FFFFFF', '#245D39'],
  ['White ink on Deep Forest hover', '#FFFFFF', '#123824'],
  ['Obsidian ink on Pistachio accent pill', '#071A12', '#B9F58B'],
  ['Pistachio accent on Obsidian hero', '#B9F58B', '#071A12'],
  ['Pistachio accent on Deep Forest hero', '#B9F58B', '#123824'],
  ['Ivory text on Deep Forest hero', '#F8FCEF', '#123824'],
  ['Light success text on success bg', '#0C5E6B', '#ECFAFC'],
  ['Light info text on info bg', '#1D4ED8', '#EFF6FF'],
  ['Light warning text on warning bg', '#8A4500', '#FFFBEB'],
  ['Light danger text on danger bg', '#B42318', '#FEF3F2'],
]

const darkTextPairs: Array<[string, string, string]> = [
  ['Ivory text on Obsidian canvas', '#F8FCEF', '#071A12'],
  ['Ivory text on Dark surface', '#F8FCEF', '#0F2A1D'],
  ['Muted text on Obsidian canvas', '#A9C4B3', '#071A12'],
  ['Muted text on Dark surface', '#A9C4B3', '#0F2A1D'],
  ['Muted text on Dark elevated surface', '#A9C4B3', '#163827'],
  ['Obsidian ink on Pistachio primary', '#071A12', '#B9F58B'],
  ['Pistachio accent on Dark surface', '#B9F58B', '#0F2A1D'],
  ['Pistachio accent on Dark elevated surface', '#B9F58B', '#163827'],
  ['Dark success text on success bg', '#67E8F9', '#0B303A'],
  ['Dark info text on info bg', '#93C5FD', '#12274A'],
  ['Dark warning text on warning bg', '#FCD34D', '#362608'],
  ['Dark danger text on danger bg', '#FDA29B', '#3A1518'],
]

const uiComponentPairs: Array<[string, string, string]> = [
  ['Light strong border on White input', '#5B7765', '#FFFFFF'],
  ['Light strong border on Ivory canvas', '#5B7765', '#F8FCEF'],
  ['Light focus ring on Ivory canvas', '#123824', '#F8FCEF'],
  ['Light success border on White', '#0E7490', '#FFFFFF'],
  ['Light info border on White', '#2563EB', '#FFFFFF'],
  ['Light warning border on White', '#B45309', '#FFFFFF'],
  ['Light danger border on White', '#D92D20', '#FFFFFF'],
  ['Dark strong border on Dark surface', '#5B8A6E', '#0F2A1D'],
  ['Dark focus ring on Obsidian canvas', '#B9F58B', '#071A12'],
]

describe('design system WCAG AA contrast tokens', () => {
  it('meets WCAG AA >= 4.5:1 for all light storefront text pairs', () => {
    for (const [label, fg, bg] of lightTextPairs) {
      expect(contrastRatio(fg, bg), `${label} (${fg} on ${bg})`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('meets WCAG AA >= 4.5:1 for all dark operator text pairs', () => {
    for (const [label, fg, bg] of darkTextPairs) {
      expect(contrastRatio(fg, bg), `${label} (${fg} on ${bg})`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('meets WCAG AA >= 3.0:1 for all UI component border and focus pairs', () => {
    for (const [label, fg, bg] of uiComponentPairs) {
      expect(contrastRatio(fg, bg), `${label} (${fg} on ${bg})`).toBeGreaterThanOrEqual(3.0)
    }
  })

  it('confirms Pistachio on Ivory fails AA and is therefore never permitted as light text', () => {
    expect(contrastRatio('#B9F58B', '#F8FCEF')).toBeLessThan(3.0)
  })
})
