import i18n, { type PostProcessorModule } from 'i18next'
import { initReactI18next } from 'react-i18next'
import { enCommon } from './locales/en/common'
import { enStorefront } from './locales/en/storefront'

export type Locale = 'en' | 'az'
export const LOCALE_STORAGE_KEY = 'commercemesh.locale'
export const PSEUDO_STORAGE_KEY = 'commercemesh.pseudo'

let pseudoEnabled = false
let operatorNamespaceRequested = false

function readStoredLocale(): Locale {
  if (typeof window === 'undefined') return 'en'
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY) === 'az' ? 'az' : 'en'
  } catch {
    return 'en'
  }
}

function readPseudoMode(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const query = new URLSearchParams(window.location.search).get('pseudo')
    if (query === '1') return true
    if (query === '0') return false
    return window.localStorage.getItem(PSEUDO_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

const accentMap: Record<string, string> = {
  a: 'ă', e: 'ē', i: 'į', o: 'ō', u: 'ū',
  A: 'Ă', E: 'Ē', I: 'Į', O: 'Ō', U: 'Ū',
}

export function pseudoExpand(text: string): string {
  // Expand visible text by ~40% while keeping {{interpolations}} intact
  const parts = text.split(/(\{\{[^}]+\}\})/g)
  const accented = parts
    .map((part) => (part.startsWith('{{') ? part : part.replace(/[aeiouAEIOU]/g, (ch) => accentMap[ch] ?? ch)))
    .join('')
  const padLen = Math.max(4, Math.ceil(text.length * 0.4))
  return `[${accented} ${'·'.repeat(padLen)}]`
}

const pseudoPostProcessor: PostProcessorModule = {
  type: 'postProcessor',
  name: 'pseudo',
  process(value: string) {
    return pseudoEnabled ? pseudoExpand(value) : value
  },
}

function syncHtmlLang(locale: string) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale === 'az' ? 'az' : 'en'
  }
}

pseudoEnabled = readPseudoMode()
const initialLocale = readStoredLocale()

void i18n
  .use(initReactI18next)
  .use(pseudoPostProcessor)
  .init({
    lng: 'en',
    fallbackLng: 'en',
    supportedLngs: ['en', 'az'],
    defaultNS: 'common',
    ns: ['common', 'storefront'],
    resources: {
      en: { common: enCommon, storefront: enStorefront },
    },
    interpolation: { escapeValue: false },
    postProcess: ['pseudo'],
    react: { useSuspense: false },
  })

syncHtmlLang(initialLocale)
i18n.on('languageChanged', syncHtmlLang)

async function loadAzStorefront() {
  if (i18n.hasResourceBundle('az', 'common') && i18n.hasResourceBundle('az', 'storefront')) return
  const [{ azCommon }, { azStorefront }] = await Promise.all([
    import('./locales/az/common'),
    import('./locales/az/storefront'),
  ])
  i18n.addResourceBundle('az', 'common', azCommon, true, true)
  i18n.addResourceBundle('az', 'storefront', azStorefront, true, true)
}

async function loadOperatorBundles(locale: Locale) {
  if (!i18n.hasResourceBundle('en', 'operator')) {
    const { enOperator } = await import('./locales/en/operator')
    i18n.addResourceBundle('en', 'operator', enOperator, true, true)
  }
  if (locale === 'az' && !i18n.hasResourceBundle('az', 'operator')) {
    const { azOperator } = await import('./locales/az/operator')
    i18n.addResourceBundle('az', 'operator', azOperator, true, true)
  }
}

export async function ensureOperatorNamespace() {
  operatorNamespaceRequested = true
  const current: Locale = i18n.language === 'az' ? 'az' : 'en'
  await loadOperatorBundles(current)
  await i18n.loadNamespaces('operator')
}

export async function changeLocale(next: Locale) {
  if (next === 'az') {
    await loadAzStorefront()
  }
  if (operatorNamespaceRequested) {
    await loadOperatorBundles(next)
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next)
    } catch {
      // Ignore restricted storage contexts
    }
  }
  await i18n.changeLanguage(next)
}

export function setPseudoLocale(enabled: boolean) {
  pseudoEnabled = enabled
  if (typeof window !== 'undefined') {
    try {
      if (enabled) window.localStorage.setItem(PSEUDO_STORAGE_KEY, '1')
      else window.localStorage.removeItem(PSEUDO_STORAGE_KEY)
    } catch {
      // Ignore restricted storage contexts
    }
  }
  void i18n.changeLanguage(i18n.language)
}

export function isPseudoLocaleEnabled() {
  return pseudoEnabled
}

export function activeLocale(): Locale {
  return i18n.language === 'az' ? 'az' : 'en'
}

// If the user explicitly stored 'az' in a prior visit, hydrate 'az' lazily on boot
if (initialLocale === 'az') {
  void changeLocale('az')
}

export { i18n }
