import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'
import { activeLocale, changeLocale, i18n, LOCALE_STORAGE_KEY, pseudoExpand, setPseudoLocale } from './config'
import { enCommon } from './locales/en/common'
import { enStorefront } from './locales/en/storefront'
import { enOperator } from './locales/en/operator'
import { azCommon } from './locales/az/common'
import { azStorefront } from './locales/az/storefront'
import { azOperator } from './locales/az/operator'

function flatten(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') {
      out[next] = value
    } else if (value && typeof value === 'object') {
      Object.assign(out, flatten(value as Record<string, unknown>, next))
    }
  }
  return out
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{([^}]+)\}\}/g)].map((m) => m[1].trim()).sort()
}

const allowedHardcodedTokens = new Set([
  'CommerceMesh', 'Gateway', 'Orders', 'Catalog', 'Inventory', 'PaymentSandbox', 'Payment', 'Sandbox',
  'HTTP', 'RabbitMQ', 'EN', 'AZ', 'SKU', 'AZN', '—', '·', '×', '/', '+', '#', '№',
])

const checkedAttributes = new Set(['aria-label', 'placeholder', 'title', 'label', 'description'])

function collectTsxFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) results.push(...collectTsxFiles(full))
    else if (entry.name.endsWith('.tsx') && !entry.name.endsWith('.test.tsx')) results.push(full)
  }
  return results
}

function isAllowedLiteral(text: string): boolean {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (!cleaned || !/[A-Za-zƏəİıÖöÜüÇçŞşĞğ]{2,}/.test(cleaned)) return true
  const tokens = cleaned.split(/[\s·/:()]+/).filter(Boolean)
  return tokens.every((tok) => allowedHardcodedTokens.has(tok))
}

afterEach(async () => {
  setPseudoLocale(false)
  window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  await changeLocale('en')
})

describe('i18n completeness, AST guards, and runtime behavior', () => {
  it('has 100% key parity, non-empty strings, and matching interpolations across en and az for all namespaces', () => {
    const pairs: Array<[string, Record<string, unknown>, Record<string, unknown>]> = [
      ['common', enCommon, azCommon],
      ['storefront', enStorefront, azStorefront],
      ['operator', enOperator, azOperator],
    ]

    for (const [ns, enObj, azObj] of pairs) {
      const enFlat = flatten(enObj)
      const azFlat = flatten(azObj)
      const enKeys = Object.keys(enFlat).sort()
      const azKeys = Object.keys(azFlat).sort()
      expect(azKeys, `Key mismatch in namespace ${ns}`).toEqual(enKeys)

      for (const key of enKeys) {
        expect(enFlat[key].trim().length, `Empty en key ${ns}:${key}`).toBeGreaterThan(0)
        expect(azFlat[key].trim().length, `Empty az key ${ns}:${key}`).toBeGreaterThan(0)
        expect(placeholders(azFlat[key]), `Interpolation mismatch in ${ns}:${key}`).toEqual(placeholders(enFlat[key]))
      }
    }
  })

  it('defaults to English without browser auto-detection, persists choice, and syncs <html lang>', async () => {
    expect(activeLocale()).toBe('en')
    expect(document.documentElement.lang).toBe('en')

    await changeLocale('az')
    expect(activeLocale()).toBe('az')
    expect(document.documentElement.lang).toBe('az')
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('az')
    expect(i18n.t('nav.catalog', { ns: 'common' })).toBe('Kataloq')

    await changeLocale('en')
    expect(activeLocale()).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(i18n.t('nav.catalog', { ns: 'common' })).toBe('Catalog')
  })

  it('expands text by at least 40% in pseudo-locale mode while preserving interpolations', () => {
    const sample = 'Order {{id}} total'
    const expanded = pseudoExpand(sample)
    expect(expanded.length).toBeGreaterThanOrEqual(Math.ceil(sample.length * 1.4))
    expect(expanded).toContain('{{id}}')

    setPseudoLocale(true)
    expect(i18n.t('nav.catalog', { ns: 'common' })).toMatch(/^\[.*·+\]$/)
  })

  it('contains zero hardcoded user-visible JSX text or label attributes across pages, components, and features', () => {
    const srcDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
    const scanRoots = ['pages', 'components', 'features'].map((sub) => path.join(srcDir, sub))
    const violations: string[] = []

    for (const root of scanRoots) {
      for (const file of collectTsxFiles(root)) {
        const content = fs.readFileSync(file, 'utf8')
        const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        const rel = path.relative(srcDir, file)

        const visit = (node: ts.Node) => {
          if (ts.isJsxText(node)) {
            const text = node.getText(sourceFile)
            if (!isAllowedLiteral(text)) {
              violations.push(`${rel} (text): "${text.replace(/\s+/g, ' ').trim()}"`)
            }
          } else if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteral(node.initializer)) {
            const name = node.name.getText(sourceFile)
            if (checkedAttributes.has(name) && !isAllowedLiteral(node.initializer.text)) {
              violations.push(`${rel} (${name}): "${node.initializer.text}"`)
            }
          }
          ts.forEachChild(node, visit)
        }
        visit(sourceFile)
      }
    }

    expect(violations).toEqual([])
  })
})
