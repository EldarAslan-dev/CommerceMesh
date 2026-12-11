import { z } from 'zod'

const email = z.string().trim().max(254, 'E-poçt ən çox 254 simvol ola bilər.').email('Düzgün e-poçt ünvanı daxil edin.')
const password = z.string().min(1, 'Parolu daxil edin.').max(72, 'Parol ən çox 72 simvol ola bilər.')

export const credentials = z.object({ email, password, fullName: z.string() })
export const registration = credentials.extend({
  fullName: z.string().trim().min(1, 'Ad və soyadı daxil edin.').max(100, 'Ad ən çox 100 simvol ola bilər.'),
  password: password.min(12, 'Parol ən azı 12 simvol olmalıdır.').refine(value => {
    const bytes = new TextEncoder().encode(value).length
    return bytes >= 12 && bytes <= 72 && value.trim() !== '' && !value.includes('\u0000')
  }, 'Parol 12–72 UTF-8 bayt arasında olmalıdır.'),
})
