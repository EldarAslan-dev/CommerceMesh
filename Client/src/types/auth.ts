import { z } from 'zod'
import { timestamp, uuid } from './api'

export const roleSchema = z.enum(['Customer', 'Operator'])
export type Role = z.infer<typeof roleSchema>
export const authSchema = z.object({
  accessToken: z.string().min(1),
  expiresAt: timestamp,
  user: z.object({
    id: uuid,
    fullName: z.string(),
    email: z.string(),
    roles: z.array(roleSchema).min(1),
  }),
})
export type AuthResponse = z.infer<typeof authSchema>
export type Session = AuthResponse & { signal: AbortSignal }
