import { z } from 'zod'

const maxInt64 = 9223372036854775807n
const amountPattern = /^\d{1,17}(?:[,.]\d{1,2})?$/

export function toMinorUnits(text: string) {
  const [whole = '0', fraction = ''] = text.trim().split(/[,.]/)
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))
}

export function fromMinorUnits(value: bigint) {
  return `${value / 100n},${String(value % 100n).padStart(2, '0')}`
}

const shortText = z.string().max(200, 'Ən çox 200 işarə yazın.').trim()
  .min(1, 'Bu sahəni doldurun.')
  .refine((value) => !Array.from(value).some((ch) => {
    const code = ch.charCodeAt(0)
    return code < 32 || (code >= 127 && code <= 159)
  }), 'İdarəetmə işarələrini silin.')

export const productForm = z.object({
  sku: shortText,
  name: shortText,
  description: z.string().max(2000, 'Ən çox 2000 işarə yazın.').trim()
    .min(1, 'Təsviri daxil edin.').refine((value) => !value.includes(String.fromCharCode(0)), 'Etibarsız işarəni silin.'),
  price: z.string().trim().refine((value) => amountPattern.test(value) && toMinorUnits(value) <= maxInt64,
    'Manatla, ən çox iki qəpik rəqəmi olan məbləğ daxil edin.'),
  isActive: z.boolean(),
})
export type ProductForm = z.infer<typeof productForm>
