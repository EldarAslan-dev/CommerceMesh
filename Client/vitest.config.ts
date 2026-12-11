import { mergeConfig, defineConfig } from 'vitest/config'
import vite from './vite.config.ts'

export default defineConfig(env => mergeConfig(vite(env), {
  test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'jsdom' },
}))
