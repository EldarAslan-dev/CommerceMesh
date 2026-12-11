import { z } from 'zod'
import { paymentScenarioSchema } from '@/features/paymentsandbox/customer/PaymentScenario'
import { cartLineSchema, maxCartLines } from '@/stores/cart'

export const checkoutSchema = z.object({
  lines: z.array(cartLineSchema).min(1).max(maxCartLines),
  sandboxPaymentScenario: paymentScenarioSchema,
})

export type CheckoutBody = z.infer<typeof checkoutSchema>
