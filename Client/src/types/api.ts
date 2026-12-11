import { z } from 'zod'

export const uuid = z.guid().refine(value => value !== '00000000-0000-0000-0000-000000000000')
export const timestamp = z.iso.datetime({ offset: true })
export const int64 = z.union([z.bigint(), z.int()]).transform(value => BigInt(value))
  .refine(value => value >= -9223372036854775808n && value <= 9223372036854775807n)

export function pageSchema<T extends z.ZodType>(item: T) {
  return z.object({
    items: z.array(item),
    page: z.int().positive(),
    pageSize: z.int().min(1).max(100),
    totalCount: int64.refine(value => value >= 0n),
  })
}
