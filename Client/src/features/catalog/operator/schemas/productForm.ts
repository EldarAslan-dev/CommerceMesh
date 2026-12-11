import { z } from 'zod'
import { activeLocale, i18n } from '@/i18n/config'

const maxInt64 = 9223372036854775807n
const amountPattern = /^\d{1,17}(?:[,.]\d{1,2})?$/

export function toMinorUnits(text: string) {
  const [whole = '0', fraction = ''] = text.trim().split(/[,.]/)
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))
}

export function fromMinorUnits(value: bigint) {
  const sep = activeLocale() === 'az' ? ',' : '.'
  return `${value / 100n}${sep}${String(value % 100n).padStart(2, '0')}`
}

export function buildProductFormSchema() {
  const t = (key: string) => i18n.t(key, { ns: 'operator' })
  const shortText = z.string().max(200, t('catalog.validation.max200')).trim()
    .min(1, t('catalog.validation.required'))
    .refine((value) => !Array.from(value).some((ch) => {
      const code = ch.charCodeAt(0)
      return code < 32 || (code >= 127 && code <= 159)
    }), t('catalog.validation.noControlChars'))

  return z.object({
    sku: shortText,
    name: shortText,
    description: z.string().max(2000, t('catalog.validation.descriptionMax')).trim()
      .min(1, t('catalog.validation.descriptionRequired'))
      .refine((value) => !value.includes(String.fromCharCode(0)), t('catalog.validation.invalidChar')),
    price: z.string().trim().refine(
      (value) => amountPattern.test(value) && toMinorUnits(value) <= maxInt64,
      t('catalog.validation.invalidPrice'),
    ),
    isActive: z.boolean(),
  })
}

export type ProductForm = z.infer<ReturnType<typeof buildProductFormSchema>>
