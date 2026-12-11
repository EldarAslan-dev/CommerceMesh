import { z } from 'zod'
import { paymentScenarioSchema } from '@/features/paymentsandbox/customer/PaymentScenario'
import { maxCartLines, maxLineQuantity } from '@/stores/cart'
import { uuid } from '@/types/api'

export const cartLineSchema = z.object({
  productId: uuid,
  quantity: z.number().int().min(1).max(maxLineQuantity),
})

export const checkoutSchema = z.object({
  lines: z.array(cartLineSchema).min(1).max(maxCartLines),
  sandboxPaymentScenario: paymentScenarioSchema,
})

export type CheckoutBody = z.infer<typeof checkoutSchema>
