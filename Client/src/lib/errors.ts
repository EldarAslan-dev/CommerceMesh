import { z } from 'zod'

const problemSchema = z.object({
  code: z.string().optional(),
  traceId: z.string().optional(),
  errors: z.record(z.string(), z.array(z.string())).optional(),
  title: z.string().optional(),
})

export class ApiError extends Error {
  readonly code?: string
  readonly traceId?: string
  readonly fields?: Record<string, string[]>
  readonly serverTitle?: string

  constructor(readonly status: number, payload?: unknown, readonly retryAt?: number) {
    super('CommerceMesh request failed')
    const result = problemSchema.safeParse(payload)
    if (result.success) {
      this.code = result.data.code
      this.traceId = result.data.traceId
      this.fields = result.data.errors
      this.serverTitle = result.data.title
    }
  }
}

const messages: Record<number, string> = {
  0: 'Şəbəkə bağlantısı kəsilib və ya sorğunun vaxtı bitib.',
  400: 'Daxil etdiyiniz məlumatları yoxlayın.',
  401: 'E-poçt və ya parol yanlışdır.',
  403: 'Bu əməliyyat üçün icazəniz yoxdur.',
  404: 'Sorğu etdiyiniz məlumat tapılmadı.',
  409: 'Məlumat dəyişib və ya göndərilən dəyər artıq mövcuddur. Yenilənmiş məlumatı yoxlayın.',
  422: 'Bu əməliyyat hazırkı məhsul, məbləğ və ya stok vəziyyətinə uyğun deyil.',
  429: 'Sorğu limiti dolub. Bir qədər sonra yenidən cəhd edin.',
  503: 'Xidmət müvəqqəti əlçatan deyil.',
}

export function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'idempotency_conflict') return 'Bu göndəriş açarı başqa səbət məlumatı ilə istifadə olunub.'
    if (error.serverTitle === 'A product with this SKU already exists.') return 'Bu SKU artıq başqa məhsula aiddir.'
    if (error.serverTitle === 'Product version no longer matches.') return 'Məhsulun versiyası dəyişib. Yenilənmiş məlumatı yoxlayın.'
    return messages[error.status] ?? 'Sorğunu tamamlamaq mümkün olmadı.'
  }
  return 'Gözlənilməz xəta baş verdi.'
}
