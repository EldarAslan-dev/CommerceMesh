import type { Role } from '@/types/auth'

export function roleHome(role?: Role) {
  return role === 'Operator' ? '/ops/sagas' : '/catalog'
}

export function safeReturnTo(input: string | null) {
  if (!input || !input.startsWith('/') || input.startsWith('//') ||
    [...input].some(character => character === '\\' || character.charCodeAt(0) <= 32)) return null
  const url = new URL(input, 'https://commercemesh.invalid')
  if (url.origin !== 'https://commercemesh.invalid' || /^\/(login|register)(\/|$)/.test(url.pathname)) return null
  return `${url.pathname}${url.search}${url.hash}`
}
