import { defineConfig, devices } from '@playwright/test'

if (process.env.COMMERCEMESH_E2E_ENV_FILE) process.loadEnvFile(process.env.COMMERCEMESH_E2E_ENV_FILE)

const baseURL = 'http://127.0.0.1:5173'
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 95_000,
  expect: { timeout: 12_000 },
  workers: 1,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL, trace: 'off', screenshot: 'off', video: 'off' },
  webServer: {
    command: 'npm run preview -- --strictPort --port 5173 --bypass-lock',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 30_000,
    env: { COMMERCEMESH_GATEWAY_URL: process.env.COMMERCEMESH_GATEWAY_URL ?? 'http://127.0.0.1:5080' },
  },
})
