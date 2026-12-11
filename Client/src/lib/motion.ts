import type { Transition } from 'motion/react'

export const MOTION_DURATION = {
  fast: 0.14,
  base: 0.22,
  emphasis: 0.36,
} as const

export const MOTION_EASE = {
  standard: [0.22, 1, 0.36, 1] as const,
  exit: [0.4, 0, 1, 1] as const,
}

export const MOTION_STAGGER = {
  tight: 0.035,
  normal: 0.055,
} as const

export const motionTransition: Record<'fast' | 'base' | 'emphasis', Transition> = {
  fast: { duration: MOTION_DURATION.fast, ease: MOTION_EASE.standard },
  base: { duration: MOTION_DURATION.base, ease: MOTION_EASE.standard },
  emphasis: { duration: MOTION_DURATION.emphasis, ease: MOTION_EASE.standard },
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function staggerDelay(index: number, cap = 8) {
  return Math.min(index, cap) * MOTION_STAGGER.tight
}
