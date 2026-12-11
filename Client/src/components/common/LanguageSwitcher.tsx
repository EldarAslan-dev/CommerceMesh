import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { activeLocale, changeLocale, type Locale } from '@/i18n/config'

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation('common')
  const [switching, setSwitching] = useState(false)
  const current: Locale = i18n.language === 'az' ? 'az' : activeLocale()

  async function select(next: Locale) {
    if (next === current || switching) return
    setSwitching(true)
    try {
      await changeLocale(next)
    } finally {
      setSwitching(false)
    }
  }

  return (
    <div className="lang-switcher" role="group" aria-label={t('nav.languageSwitcher')}>
      <button
        type="button"
        className={`lang-option ${current === 'en' ? 'active' : ''}`}
        aria-pressed={current === 'en'}
        aria-label={t('nav.switchToEn')}
        disabled={switching}
        data-testid="lang-en"
        onClick={() => void select('en')}
      >
        EN
      </button>
      <button
        type="button"
        className={`lang-option ${current === 'az' ? 'active' : ''}`}
        aria-pressed={current === 'az'}
        aria-label={t('nav.switchToAz')}
        disabled={switching}
        data-testid="lang-az"
        onClick={() => void select('az')}
      >
        AZ
      </button>
    </div>
  )
}
