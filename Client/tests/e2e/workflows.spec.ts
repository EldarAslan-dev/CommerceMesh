import { expect, test } from '@playwright/test'
import {
  apiLogin, apiRegister, checkout, controlService, customerEmail, gateway, inspect, makeProduct,
  seed, sendCheckout, testPassword, uiLogin, uiRegister,
} from './fixtures'

const api = `${gateway}/api`

test.beforeAll(async ({ request }) => {
  expect((await request.get(`${gateway}/health/ready`)).status()).toBe(200)
})

test('home, catalog, customer checkout through inventory commit, decline compensation, and order history', async ({ page, request }) => {
  const faults: string[] = []
  page.on('pageerror', error => faults.push(error.name))
  const email = customerEmail()

  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByTestId('home-cta-catalog')).toBeVisible()
  await inspect(page, 'home')

  await page.goto('/login')
  await expect(page.getByTestId('login-heading')).toBeVisible()
  await inspect(page, 'login', false, true)

  await page.goto('/catalog')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('article .product-add').first()).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.locator('.skip-link')).toBeFocused()
  await page.getByRole('searchbox').fill('MESH')
  await expect(page.locator(`article[data-sku="${seed.sku}"]`)).toBeVisible()
  await page.getByRole('heading', { level: 1 }).click()
  await inspect(page, 'storefront')

  await uiRegister(page, email)
  await checkout(page, seed.sku, true)
  await page.getByTestId('scenario-Success').check()
  await inspect(page, 'checkout')
  const success = await sendCheckout(page, 'Success')
  await expect(page.getByTestId('order-tracking-panel')).toHaveAttribute('data-status', 'Confirmed')
  await expect(page.getByText('ReservationCommitted', { exact: true })).toBeVisible()
  await inspect(page, 'order-tracking')

  const headers = await apiLogin(request, { email, password: testPassword })
  const key = success.request.headers()['idempotency-key']
  expect(key).toBeTruthy()
  const data = success.request.postDataJSON()
  const duplicate = await request.post(`${api}/orders`, { headers: { ...headers, 'Idempotency-Key': key }, data })
  expect(duplicate.status()).toBe(202)
  expect((await duplicate.json()).id).toBe(success.id)
  const conflict = await request.post(`${api}/orders`, {
    headers: { ...headers, 'Idempotency-Key': key }, data: { ...data, sandboxPaymentScenario: 'Decline' },
  })
  expect(conflict.status()).toBe(409)
  expect((await conflict.json()).code).toBe('idempotency_conflict')

  await checkout(page, seed.sku)
  await sendCheckout(page, 'Decline')
  await expect(page.getByTestId('order-tracking-panel')).toHaveAttribute('data-status', 'Failed')
  await expect(page.getByText('PaymentFailed', { exact: true })).toBeVisible()
  await expect(page.getByText('ReservationReleased', { exact: true })).toBeVisible()
  await inspect(page, 'order-decline', true)

  await page.getByTestId('back-to-orders').click()
  await expect(page).toHaveURL(/\/orders$/)
  await expect(page.locator('.customer-order-row[data-status="Confirmed"]').first()).toBeVisible()
  await expect(page.locator('.customer-order-row[data-status="Failed"]').first()).toBeVisible()
  await inspect(page, 'order-history', false, true)
  expect(faults).toEqual([])
})

test('insufficient stock fails before any payment event, and roles and sessions remain isolated', async ({ page, request }) => {
  const operator = await apiLogin(request)
  const product = await makeProduct(request, operator, 0)
  const email = customerEmail()
  await uiRegister(page, email)
  await checkout(page, product.sku)
  const order = await sendCheckout(page, 'Success')
  await expect(page.getByTestId('order-tracking-panel')).toHaveAttribute('data-status', 'Failed')
  await expect(page.getByText('StockRejected', { exact: true })).toBeVisible()
  const events = await request.get(`${api}/ops/events?orderId=${order.id}`, { headers: operator })
  expect(events.status()).toBe(200)
  expect((await events.json()).items.map((item: { type: string }) => item.type)).not.toContain('PaymentSucceeded')

  await page.getByTestId('nav-signout').click()
  await expect(page.getByTestId('nav-login')).toBeVisible()
  const storage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }))
  expect(storage).not.toMatch(/accessToken|Bearer|eyJhbGci|@example\.test/)

  const secondEmail = customerEmail()
  const second = await apiRegister(request, secondEmail)
  expect((await request.get(`${api}/orders/${order.id}`, { headers: second })).status()).toBe(404)
  expect((await request.get(`${api}/ops/sagas`, { headers: second })).status()).toBe(403)
  expect((await request.get(`${api}/ops/services`)).status()).toBe(401)

  await uiLogin(page, `/orders/${order.id}`, { email: secondEmail, password: testPassword })
  await expect(page.getByRole('heading', { name: 'Order not found' })).toBeVisible()
  await page.getByTestId('nav-signout').click()
  await page.goto('/login?returnTo=%2Fops%2Fsagas')
  await page.getByTestId('auth-email').fill(secondEmail)
  await page.getByTestId('auth-password').fill(testPassword)
  await page.getByTestId('auth-submit').click()
  await expect(page).toHaveURL(/\/403$/)
  await expect(page.getByTestId('forbidden-page')).toBeVisible()
  await inspect(page, 'forbidden', false, true)
})

test('an ambiguous checkout response replays one real order and the same request', async ({ page }) => {
  await uiRegister(page, customerEmail())
  await checkout(page, seed.sku)
  await page.getByTestId('scenario-Success').check()
  const observed: { id: string; key: string; body: unknown }[] = []
  await page.route('**/api/orders', async route => {
    const request = route.request()
    const response = await route.fetch({ maxRetries: 0 })
    expect(response.status()).toBe(202)
    const { id } = await response.json()
    observed.push({ id, key: request.headers()['idempotency-key'], body: request.postDataJSON() })
    if (observed.length === 1) await route.abort('connectionreset')
    else await route.fulfill({ response })
  })
  await page.getByTestId('checkout-submit').click()
  await expect(page.getByTestId('ambiguous-checkout-notice')).toBeVisible()
  await page.getByTestId('checkout-submit').click()
  await expect(page.getByTestId('order-tracking-panel')).toHaveAttribute('data-status', 'Confirmed')
  expect(observed).toHaveLength(2)
  expect(observed[1]).toEqual(observed[0])
})

test('operator dashboard, saga timeline, correlation filter, and readiness at six widths', async ({ page, request }) => {
  const customer = await apiRegister(request)
  const order = await request.post(`${api}/orders`, {
    headers: { ...customer, 'Idempotency-Key': crypto.randomUUID() },
    data: { lines: [{ productId: seed.id, quantity: 1 }], sandboxPaymentScenario: 'Decline' },
  })
  expect(order.status()).toBe(202)
  const { id } = await order.json() as { id: string }
  await expect.poll(async () => (await (await request.get(`${api}/orders/${id}`, { headers: customer })).json()).status).toBe('Failed')

  const faults: string[] = []
  page.on('pageerror', error => faults.push(error.name))
  await uiLogin(page, '/ops/sagas')
  await expect(page.getByTestId(`open-saga-${id}`)).toBeVisible()
  await inspect(page, 'operator-dashboard')

  await page.getByTestId(`open-saga-${id}`).click()
  await expect(page).toHaveURL(new RegExp(`/ops/sagas/${id}$`))
  await expect(page.getByText('ReservationReleased', { exact: true })).toBeVisible()
  await inspect(page, 'saga-detail')

  await page.getByTestId('open-in-events').click()
  await expect(page).toHaveURL(new RegExp(`orderId=${id}`))
  await expect(page.getByRole('button', { name: /ReservationReleased/ })).toBeVisible()
  await page.getByRole('button', { name: /ReservationReleased/ }).click()
  await inspect(page, 'event-explorer')

  await page.locator('.ops-sidebar a[href="/ops/services"]').click()
  await expect(page.locator('article[data-health="Ready"]')).toHaveCount(4)
  await inspect(page, 'service-health')

  await page.setViewportSize({ width: 390, height: 844 })
  const trigger = page.getByTestId('ops-drawer-open')
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(trigger).toBeFocused()
  expect(faults).toEqual([])
})

test('operator catalog and stock writes use version review after conflicts', async ({ page, request }) => {
  const headers = await apiLogin(request)
  const product = await makeProduct(request, headers, 5)
  await uiLogin(page, `/ops/catalog?search=${product.sku}`)
  await page.getByTestId(`edit-product-${product.sku}`).click()
  await expect(page.locator('#product-editor-title')).toBeFocused()
  await inspect(page, 'operator-catalog', false, true)
  await page.locator('#product-description').fill('Operator saved edit description.')
  const changed = await request.put(`${api}/ops/catalog/products/${product.id}`, {
    headers, data: { ...product, description: 'Parallel operator description.', isActive: true },
  })
  expect(changed.status()).toBe(200)
  await page.getByTestId('product-save').click()
  await expect(page.getByTestId('product-apply-version')).toBeEnabled()
  await expect(page.locator('#product-description')).toHaveValue('Operator saved edit description.')
  await expect(page.getByTestId('product-save')).toBeDisabled()
  await page.getByTestId('product-apply-version').click()
  await page.getByTestId('product-save').click()
  await expect(page.locator('.ops-success')).toBeVisible()

  await page.locator('.ops-sidebar a[href="/ops/inventory"]').click()
  await page.getByTestId(`adjust-stock-${product.id}`).click()
  await expect(page.locator('#stock-editor-title')).toBeFocused()
  await inspect(page, 'operator-inventory', false, true)
  await page.locator('#stock-delta').fill('2')
  await page.locator('#stock-reason').fill('Operator audit adjustment.')
  const adjust = await request.post(`${api}/ops/inventory/adjust`, {
    headers, data: { productId: product.id, delta: 1, reason: 'Parallel update in isolated suite', expectedVersion: 1 },
  })
  expect(adjust.status()).toBe(200)
  await page.getByTestId('stock-review-submit').click()
  await page.getByTestId('confirm-dialog-submit').click()
  await expect(page.getByTestId('stock-apply-version')).toBeEnabled()
  await page.getByTestId('stock-apply-version').click()
  await page.getByTestId('stock-review-submit').click()
  await page.getByTestId('confirm-dialog-submit').click()
  await expect(page.getByTestId('stock-saved-notice')).toContainText('8')
})

test('payment restart is visible through real readiness and order recovery', async ({ page, browser, request }) => {
  test.skip(!process.env.COMMERCEMESH_E2E_COMPOSE_PROJECT, 'Requires explicitly isolated Compose project.')
  await uiRegister(page, customerEmail())
  const observer = await browser.newPage()
  await uiLogin(observer, '/ops/services')
  await expect(observer.locator('article[data-health="Ready"]')).toHaveCount(4)
  try {
    controlService('stop')
    await observer.getByTestId('ops-refresh').click()
    await expect(observer.locator('article[data-health="Unavailable"]')).toHaveCount(1)
    await checkout(page, seed.sku)
    await sendCheckout(page, 'Success')
    await expect(page.getByTestId('order-tracking-panel')).toHaveAttribute('data-status', 'StockReserved')
    await inspect(page, 'restart-in-progress', true)
  } finally {
    controlService('start')
  }
  await expect.poll(async () => (await request.get(`${gateway}/health/ready`)).status()).toBe(200)
  await expect(page.getByTestId('order-tracking-panel')).toHaveAttribute('data-status', 'Confirmed', { timeout: 40_000 })
  await expect(page.getByText('ReservationCommitted', { exact: true })).toBeVisible()
  await inspect(page, 'restart-recovered', true)
  await observer.close()
})

test('catalog network error is distinct from empty and recovers', async ({ page, context }) => {
  await page.goto('/catalog')
  await expect(page.locator('article .product-add').first()).toBeVisible()
  await page.route('**/api/catalog/products?*', route => route.abort('internetdisconnected'))
  await page.getByRole('searchbox').fill(seed.sku)
  await expect(page.getByRole('alert')).toBeVisible()
  await inspect(page, 'network-error', false, true)
  await page.unroute('**/api/catalog/products?*')
  await context.setOffline(false)
  await page.getByRole('alert').getByRole('button').click()
  await expect(page.locator(`article[data-sku="${seed.sku}"]`)).toBeVisible()
})

test('operator creates, initializes, and deactivates a product using the browser', async ({ page, request }) => {
  const sku = `BROWSER-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  const name = `Browser test ${sku}`
  await uiLogin(page, '/ops/catalog')
  await page.getByTestId('ops-new-product').click()
  await page.locator('#product-sku').fill(sku)
  await page.locator('#product-name').fill(name)
  await page.locator('#product-description').fill('Catalog and inventory browser integration item.')
  await page.locator('#product-price').fill('21.90')
  const creation = page.waitForResponse(response => response.url().endsWith('/api/ops/catalog/products') && response.request().method() === 'POST')
  await page.getByTestId('product-save').click()
  const created = await creation
  expect(created.status()).toBe(201)
  const { id } = await created.json() as { id: string }

  await page.locator('.ops-sidebar a[href="/ops/inventory"]').click()
  await page.getByTestId('ops-init-stock').click()
  await page.locator('#stock-picker-search').fill(sku)
  await page.getByRole('button', { name: new RegExp(sku) }).click()
  await page.locator('#stock-delta').fill('3')
  await page.locator('#stock-reason').fill('Initial browser verification.')
  await page.getByTestId('stock-review-submit').click()
  await page.getByTestId('confirm-dialog-submit').click()
  await expect(page.getByTestId('stock-saved-notice')).toContainText('3')

  await page.locator('.ops-sidebar a[href="/ops/catalog"]').click()
  await page.locator('#operator-catalog-search').fill(sku)
  await page.getByTestId(`edit-product-${sku}`).click()
  await page.locator('#product-active').uncheck()
  await page.getByTestId('product-save').click()
  await expect(page.locator(`tr[data-sku="${sku}"] .status-badge.neutral`)).toBeVisible()
  expect((await request.get(`${api}/catalog/products/${id}`)).status()).toBe(404)
})

test('operator retry accepts current compensation version and waits for stock release', async ({ page, request }) => {
  test.skip(!process.env.COMMERCEMESH_E2E_COMPOSE_PROJECT, 'Requires explicitly isolated Compose project.')
  const customer = await apiRegister(request)
  let id = ''
  try {
    controlService('stop')
    const started = await request.post(`${api}/orders`, {
      headers: { ...customer, 'Idempotency-Key': crypto.randomUUID() },
      data: { lines: [{ productId: seed.id, quantity: 1 }], sandboxPaymentScenario: 'Decline' },
    })
    expect(started.status()).toBe(202)
    id = (await started.json()).id
    const status = async () => (await (await request.get(`${api}/orders/${id}`, { headers: customer })).json()).status
    await expect.poll(status).toBe('StockReserved')
    controlService('stop', 'inventory')
    controlService('start')
    await expect.poll(status, { timeout: 25_000 }).toBe('Compensating')

    await uiLogin(page, `/ops/sagas/${id}`)
    await page.locator('#retry-reason').fill('Inventory service is restarting.')
    const retry = page.waitForResponse(response => response.url().endsWith('/retry') && response.request().method() === 'POST')
    await page.getByTestId('saga-retry-submit').click()
    expect((await retry).status()).toBe(202)
    await expect(page.getByTestId('saga-retry-accepted')).toBeVisible()
    expect(await status()).toBe('Compensating')
  } finally {
    controlService('start')
    controlService('start', 'inventory')
  }
  await expect.poll(async () => (
    await (await request.get(`${api}/orders/${id}`, { headers: customer })).json()
  ).status, { timeout: 35_000 }).toBe('Failed')
})
