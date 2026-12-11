import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, type APIRequestContext, type Page } from '@playwright/test'

export const gateway = process.env.COMMERCEMESH_GATEWAY_URL ?? 'http://127.0.0.1:5080'
const api = `${gateway}/api`
export const widths = [360, 390, 768, 1024, 1440, 1920]
export const seed = { id: '10000000-0000-0000-0000-000000000001', sku: 'MESH-001' }
export const testPassword = 'synthetic-customer-2026!'
export const customerEmail = () => `customer-${crypto.randomUUID()}@example.test`
export const operatorCredentials = () => {
  const email = process.env.OPERATOR_EMAIL
  const password = process.env.OPERATOR_PASSWORD
  if (!email || !password) throw new Error('Configure OPERATOR_EMAIL and OPERATOR_PASSWORD for the real backend E2E.')
  return { email, password }
}

export async function apiLogin(request: APIRequestContext, credentials = operatorCredentials()) {
  const response = await request.post(`${api}/auth/login`, { data: credentials })
  expect(response.status()).toBe(200)
  const { accessToken } = await response.json()
  return { Authorization: `Bearer ${accessToken}` }
}

export async function apiRegister(request: APIRequestContext, email = customerEmail()) {
  const response = await request.post(`${api}/auth/register`, {
    data: { fullName: 'Test Customer', email, password: testPassword },
  })
  expect(response.status()).toBe(201)
  const { accessToken } = await response.json()
  return { Authorization: `Bearer ${accessToken}` }
}

export async function makeProduct(request: APIRequestContext, headers: Record<string, string>, stock: number) {
  const sku = `VERIFY-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  const response = await request.post(`${api}/ops/catalog/products`, {
    headers,
    data: {
      sku,
      name: `Verification product ${sku}`,
      description: 'Synthetic product created by live E2E suite.',
      priceMinor: 2190,
      isActive: true,
    },
  })
  expect(response.status()).toBe(201)
  const product = await response.json() as { id: string; sku: string; name: string; description: string; priceMinor: number; version: number }
  if (stock) {
    const initialized = await request.post(`${api}/ops/inventory/adjust`, {
      headers,
      data: { productId: product.id, delta: stock, expectedVersion: 0, reason: 'Phase 04 isolated fixture' },
    })
    expect(initialized.status()).toBe(200)
  }
  return product
}

export async function uiLogin(page: Page, path: string, credentials = operatorCredentials()) {
  await page.goto(`/login?${new URLSearchParams({ returnTo: path })}`)
  await page.getByTestId('auth-email').fill(credentials.email)
  await page.getByTestId('auth-password').fill(credentials.password)
  await page.getByTestId('auth-submit').click()
  await expect(page).toHaveURL(url => url.pathname === path.split('?')[0])
}

export async function uiRegister(page: Page, email: string) {
  await page.goto('/register?returnTo=%2Fcatalog')
  await page.getByTestId('auth-fullname').fill('Test Customer')
  await page.getByTestId('auth-email').fill(email)
  await page.getByTestId('auth-password').fill(testPassword)
  await page.getByTestId('auth-submit').click()
  await expect(page).toHaveURL(/\/catalog$/)
}

export async function checkout(page: Page, sku: string, auditCart = false) {
  await page.locator('header nav a[href="/catalog"]').click()
  await expect(page).toHaveURL(/\/catalog/)
  await page.getByRole('searchbox').fill(sku)
  await expect(page).toHaveURL(url => url.searchParams.get('search') === sku)
  await page.getByTestId(`add-to-cart-${sku}`).click()
  await page.getByTestId('nav-cart').click()
  if (auditCart) {
    await expect(page.getByTestId('proceed-checkout')).toBeVisible()
    await inspect(page, 'populated-cart', false, true)
  }
  await page.getByTestId('proceed-checkout').click()
  await expect(page).toHaveURL(/\/checkout$/)
}

export async function sendCheckout(page: Page, scenario: 'Success' | 'Decline') {
  await page.getByTestId(`scenario-${scenario}`).check()
  const accepted = page.waitForResponse(response => response.url().endsWith('/api/orders') && response.request().method() === 'POST')
  await page.getByTestId('checkout-submit').click()
  const response = await accepted
  expect(response.status()).toBe(202)
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/i)
  return { id: (await response.json()).id as string, request: response.request() }
}

export async function inspect(page: Page, slug: string, desktopOnly = false, auditOnly = false) {
  for (const width of desktopOnly ? [1440] : widths) {
    const height = width <= 390 ? 844 : 900
    await page.setViewportSize({ width, height })
    await page.evaluate(() => document.fonts.ready.then(() => window.scrollTo(0, 0)))
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${slug} at ${width}px`).toBeLessThanOrEqual(width)
    if (width === 390 || width === 1440) {
      const report = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(report.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(node => node.target) }))).toEqual([])
    }
    if (process.env.COMMERCEMESH_CAPTURE === '1') {
      const published = !auditOnly && (width === 390 || width === 1440)
      const folder = resolve(published ? '../docs/assets/screenshots' : 'test-results/visual-review')
      const suffix = published ? (width === 390 ? 'mobile' : 'desktop') : String(width)
      await mkdir(folder, { recursive: true })
      await page.screenshot({ path: resolve(folder, `${slug}-${suffix}.png`), animations: 'disabled', fullPage: false })
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 })
}

export function controlService(action: 'stop' | 'start', service: 'payment' | 'inventory' = 'payment') {
  const project = process.env.COMMERCEMESH_E2E_COMPOSE_PROJECT
  const envFile = process.env.COMMERCEMESH_E2E_ENV_FILE
  if (!project || !/^[a-z0-9-]+$/.test(project) || project === 'commercemesh' || !envFile) {
    throw new Error('Service restart requires an explicit isolated Compose project and environment file.')
  }
  execFileSync('docker', ['compose', '--env-file', resolve(envFile), '-p', project, action, service], {
    cwd: resolve('..'), stdio: 'ignore', timeout: 25_000,
  })
}
