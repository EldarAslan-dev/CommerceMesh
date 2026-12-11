import type { ReactNode } from 'react'
import { AnimatePresence, domAnimation, LazyMotion, MotionConfig, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { motionTransition, staggerDelay } from '@/lib/motion'

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  )
}

export function MotionReveal({ children, index = 0, className }: { children: ReactNode; index?: number; className?: string }) {
  const reduced = useReducedMotion()
  return (
    <m.div
      className={className}
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...motionTransition.base, delay: reduced ? 0 : staggerDelay(index) }}
    >
      {children}
    </m.div>
  )
}

export function MotionStatusSwap({ stateKey, children, className }: { stateKey: string; children: ReactNode; className?: string }) {
  const reduced = useReducedMotion()
  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div
        key={stateKey}
        className={className}
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
        transition={reduced ? motionTransition.fast : motionTransition.base}
      >
        {children}
      </m.div>
    </AnimatePresence>
  )
}
