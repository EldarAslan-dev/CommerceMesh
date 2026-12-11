import { activeLocale, type Locale } from '@/i18n/config'

const localeTag: Record<Locale, string> = {
  en: 'en-US',
  az: 'az-AZ',
}

const numberFormatters = new Map<string, Intl.NumberFormat>()
const dateFormatters = new Map<string, Intl.DateTimeFormat>()
const collators = new Map<string, Intl.Collator>()

function getTag(locale?: Locale) {
  return localeTag[locale ?? activeLocale()]
}

function getNumberFormatter(tag: string) {
  let formatter = numberFormatters.get(tag)
  if (!formatter) {
    formatter = new Intl.NumberFormat(tag)
    numberFormatters.set(tag, formatter)
  }
  return formatter
}

function getDateFormatter(tag: string) {
  let formatter = dateFormatters.get(tag)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(tag, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    dateFormatters.set(tag, formatter)
  }
  return formatter
}

function getDecimalSeparator(tag: string) {
  const parts = new Intl.NumberFormat(tag, { minimumFractionDigits: 1 }).formatToParts(1.1)
  return parts.find((part) => part.type === 'decimal')?.value ?? '.'
}

export function numeric(value: bigint | number, locale?: Locale) {
  return getNumberFormatter(getTag(locale)).format(value)
}

export function dateTime(value: string, locale?: Locale) {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return getDateFormatter(getTag(locale)).format(parsed)
}

export function money(minor: bigint, currency = 'AZN', locale?: Locale) {
  const tag = getTag(locale)
  const magnitude = minor < 0n ? -minor : minor
  const whole = getNumberFormatter(tag).format(magnitude / 100n)
  const fraction = String(magnitude % 100n).padStart(2, '0')
  const decimal = getDecimalSeparator(tag)
  const sign = minor < 0n ? '−' : ''
  return `${sign}${whole}${decimal}${fraction} ${currency}`
}

export function compareText(left: string, right: string, locale?: Locale) {
  const tag = getTag(locale)
  let collator = collators.get(tag)
  if (!collator) {
    collator = new Intl.Collator(tag, { sensitivity: 'base', numeric: true })
    collators.set(tag, collator)
  }
  return collator.compare(left, right)
}
