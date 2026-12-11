import { z } from 'zod'
import { i18n } from '@/i18n/config'

const t = (key: string) => i18n.t(key, { ns: 'common' })

export function buildAuthSchemas() {
  const email = z.string().trim().max(254, t('auth.validation.emailMax')).email(t('auth.validation.emailInvalid'))
  const password = z.string().min(1, t('auth.validation.passwordRequired')).max(72, t('auth.validation.passwordMax'))

  const credentials = z.object({ email, password, fullName: z.string() })
  const registration = credentials.extend({
    fullName: z.string().trim().min(1, t('auth.validation.fullNameRequired')).max(100, t('auth.validation.fullNameMax')),
    password: password.min(12, t('auth.validation.passwordMin')).refine(value => {
      const bytes = new TextEncoder().encode(value).length
      return bytes >= 12 && bytes <= 72 && value.trim() !== '' && !value.includes('\u0000')
    }, t('auth.validation.passwordBytes')),
  })
  return { credentials, registration }
}

export const { credentials, registration } = buildAuthSchemas()
