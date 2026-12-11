import { expect, test } from '@playwright/test'
import {
  apiLogin, apiRegister, checkout, controlService, customerEmail, gateway, inspect, makeProduct,
  seed, sendCheckout, testPassword, uiLogin, uiRegister,
} from './fixtures'

const api = `${gateway}/api`

test.beforeAll(async ({ request }) => {
  expect((await request.get(`${gateway}/health/ready`)).status()).toBe(200)
})

test('customer checkout through inventory commit, decline compensation, and order history', async ({ page, request }) => {
  const faults: string[] = []
  page.on('pageerror', error => faults.push(error.name))
  const email = customerEmail()
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Hesaba daxil olun' })).toBeVisible()
  await inspect(page, 'login', false, true)
  await page.goto('/catalog')
  await expect(page.getByRole('heading', { name: 'Məhsul kataloqu' })).toBeVisible()
  await expect(page.getByRole('button', { name: /səbətə əlavə et/i }).first()).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Əsas məzmuna keç' })).toBeFocused()
  await page.getByRole('searchbox').fill('MESH')
  await expect(page.getByText('MESH-001', { exact: true })).toBeVisible()
  await page.getByRole('heading', { name: 'Məhsul kataloqu' }).click()
  await inspect(page, 'storefront')

  await uiRegister(page, email)
  await checkout(page, seed.sku, true)
  await page.getByRole('radio', { name: /Uğurlu ödəniş/ }).check()
  await inspect(page, 'checkout')
  const success = await sendCheckout(page, 'Success')
  await expect(page.getByRole('status').getByText('Təsdiqlənib', { exact: true })).toBeVisible()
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
  await expect(page.getByRole('status').getByText('Uğursuz', { exact: true })).toBeVisible()
  await expect(page.getByText('PaymentFailed', { exact: true })).toBeVisible()
  await expect(page.getByText('ReservationReleased', { exact: true })).toBeVisible()
  await inspect(page, 'order-decline', true)
  await page.getByRole('link', { name: 'Sifarişlərimə qayıt' }).click()
  await expect(page.getByRole('heading', { name: 'Sifarişlərim' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Təsdiqlənib/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Uğursuz/ })).toBeVisible()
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
  await expect(page.getByRole('status').getByText('Uğursuz', { exact: true })).toBeVisible()
  await expect(page.getByText('StockRejected', { exact: true })).toBeVisible()
  const events = await request.get(`${api}/ops/events?orderId=${order.id}`, { headers: operator })
  expect(events.status()).toBe(200)
  expect((await events.json()).items.map((item: { type: string }) => item.type)).not.toContain('PaymentSucceeded')
  await page.getByRole('button', { name: 'Çıxış' }).click()
  await expect(page.getByRole('link', { name: 'Daxil ol' })).toBeVisible()
  const storage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }))
  expect(storage).not.toMatch(/accessToken|Bearer|eyJhbGci|@example\.test/)
  const secondEmail = customerEmail()
  const second = await apiRegister(request, secondEmail)
  expect((await request.get(`${api}/orders/${order.id}`, { headers: second })).status()).toBe(404)
  expect((await request.get(`${api}/ops/sagas`, { headers: second })).status()).toBe(403)
  expect((await request.get(`${api}/ops/services`)).status()).toBe(401)
  await uiLogin(page, `/orders/${order.id}`, { email: secondEmail, password: testPassword })
  await expect(page.getByRole('heading', { name: 'Sifariş tapılmadı' })).toBeVisible()
  await page.getByRole('button', { name: 'Çıxış' }).click()
  await page.goto('/login?returnTo=%2Fops%2Fsagas')
  await page.getByLabel('E-poçt').fill(secondEmail)
  await page.getByLabel('Parol', { exact: true }).fill(testPassword)
  await page.getByRole('button', { name: 'Daxil ol', exact: true }).click()
  await expect(page).toHaveURL(/\/403$/)
  await inspect(page, 'forbidden', false, true)
})

test('an ambiguous checkout response replays one real order and the same request', async ({ page }) => {
  await uiRegister(page, customerEmail())
  await checkout(page, seed.sku)
  await page.getByRole('radio', { name: /Uğurlu ödəniş/ }).check()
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
  await page.getByRole('button', { name: 'Sifarişi göndər' }).click()
  await expect(page.getByText('Sifarişin qəbul edilib-edilmədiyi bilinmir.')).toBeVisible()
  await page.getByRole('button', { name: 'Eyni sifarişi göndər' }).click()
  await expect(page.getByRole('status').getByText('Təsdiqlənib', { exact: true })).toBeVisible()
  expect(observed).toHaveLength(2)
  expect(observed[1]).toEqual(observed[0])
})

test('operator dashboard, saga timeline, correlation filter, and readiness at five widths', async ({ page, request }) => {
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
  await expect(page.getByRole('link', { name: `${id} detallarını aç` })).toBeVisible()
  await inspect(page, 'operator-dashboard')
  await page.getByRole('link', { name: `${id} detallarını aç` }).click()
  await expect(page.getByRole('heading', { name: 'Saga detalları' })).toBeVisible()
  await expect(page.getByText('ReservationReleased', { exact: true })).toBeVisible()
  await inspect(page, 'saga-detail')
  await page.getByRole('link', { name: 'Jurnalda aç' }).click()
  await expect(page).toHaveURL(new RegExp(`orderId=${id}`))
  await expect(page.getByRole('button', { name: /ReservationReleased/ })).toBeVisible()
  await page.getByRole('button', { name: /ReservationReleased/ }).click()
  await inspect(page, 'event-explorer')
  await page.getByRole('link', { name: 'Xidmətlər', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Xidmətlərin vəziyyəti' })).toBeVisible()
  await expect(page.getByText('Hazır', { exact: true })).toHaveCount(4)
  await inspect(page, 'service-health')
  await page.setViewportSize({ width: 390, height: 844 })
  const trigger = page.getByRole('button', { name: 'Menyunu aç' })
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
  await page.getByRole('button', { name: `${product.name} məhsulunu redaktə et` }).click()
  await expect(page.getByRole('heading', { name: 'Məhsulu redaktə et' })).toBeFocused()
  await inspect(page, 'operator-catalog', false, true)
  await page.getByLabel('Təsvir').fill('Operatorun saxlanılan düzəlişi.')
  const changed = await request.put(`${api}/ops/catalog/products/${product.id}`, {
    headers, data: { ...product, description: 'Başqa operatorun təsviri.', isActive: true },
  })
  expect(changed.status()).toBe(200)
  await page.getByRole('button', { name: 'Məhsulu saxla' }).click()
  await expect(page.getByRole('button', { name: 'Cari versiyanı tətbiq et' })).toBeEnabled()
  await expect(page.getByLabel('Təsvir')).toHaveValue('Operatorun saxlanılan düzəlişi.')
  await expect(page.getByRole('button', { name: 'Məhsulu saxla' })).toBeDisabled()
  await page.getByRole('button', { name: 'Cari versiyanı tətbiq et' }).click()
  await page.getByRole('button', { name: 'Məhsulu saxla' }).click()
  await expect(page.getByRole('status')).toContainText(/Məhsul/)
  await page.getByRole('link', { name: 'Stok', exact: true }).click()
  await page.getByRole('button', { name: `${product.id} stokunu düzəlt` }).click()
  await expect(page.getByRole('heading', { name: 'Stok düzəlişi' })).toBeFocused()
  await inspect(page, 'operator-inventory', false, true)
  await page.getByLabel('Miqdar dəyişikliyi').fill('2')
  await page.getByLabel('Səbəb', { exact: true }).fill('Operatorun sınaq düzəlişi.')
  const adjust = await request.post(`${api}/ops/inventory/adjust`, {
    headers, data: { productId: product.id, delta: 1, reason: 'Parallel update in isolated suite', expectedVersion: 1 },
  })
  expect(adjust.status()).toBe(200)
  await page.getByRole('button', { name: 'Düzəlişə bax' }).click()
  await page.getByRole('button', { name: 'Düzəlişi təsdiqlə' }).click()
  await expect(page.getByRole('button', { name: 'Cari versiyanı tətbiq et' })).toBeEnabled()
  await page.getByRole('button', { name: 'Cari versiyanı tətbiq et' }).click()
  await page.getByRole('button', { name: 'Düzəlişə bax' }).click()
  await page.getByRole('button', { name: 'Düzəlişi təsdiqlə' }).click()
  await expect(page.getByText('Stok yeniləndi. Mövcud miqdar: 8', { exact: false })).toBeVisible()
})

test('payment restart is visible through real readiness and order recovery', async ({ page, browser, request }) => {
  test.skip(!process.env.COMMERCEMESH_E2E_COMPOSE_PROJECT, 'Requires explicitly isolated Compose project.')
  await uiRegister(page, customerEmail())
  const observer = await browser.newPage()
  await uiLogin(observer, '/ops/services')
  await expect(observer.getByText('Hazır', { exact: true })).toHaveCount(4)
  try {
    controlService('stop')
    await observer.getByRole('button', { name: 'Yenilə' }).click()
    await expect(observer.getByText('Əlçatmaz', { exact: true })).toBeVisible()
    await checkout(page, seed.sku)
    await sendCheckout(page, 'Success')
    await expect(page.getByText('Stok ayrılıb', { exact: true })).toBeVisible()
    await inspect(page, 'restart-in-progress', true)
  } finally {
    controlService('start')
  }
  await expect.poll(async () => (await request.get(`${gateway}/health/ready`)).status()).toBe(200)
  await expect(page.getByRole('status').getByText('Təsdiqlənib', { exact: true })).toBeVisible({ timeout: 40_000 })
  await expect(page.getByText('ReservationCommitted', { exact: true })).toBeVisible()
  await inspect(page, 'restart-recovered', true)
  await observer.close()
})

test('catalog network error is distinct from empty and recovers', async ({ page, context }) => {
  await page.goto('/catalog')
  await expect(page.getByRole('button', { name: /səbətə əlavə et/i }).first()).toBeVisible()
  await page.route('**/api/catalog/products?*', route => route.abort('internetdisconnected'))
  await page.getByRole('searchbox').fill(seed.sku)
  await expect(page.getByRole('alert')).toContainText('Şəbəkə bağlantısı')
  await inspect(page, 'network-error', false, true)
  await page.unroute('**/api/catalog/products?*')
  await context.setOffline(false)
  await page.getByRole('button', { name: 'Yenidən yoxla' }).click()
  await expect(page.getByRole('button', { name: /səbətə əlavə et/i })).toHaveCount(1)
})

test('operator creates, initializes, and deactivates a product using the browser', async ({ page, request }) => {
  const sku = `BROWSER-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  const name = `Brauzer sınağı ${sku}`
  await uiLogin(page, '/ops/catalog')
  await page.getByRole('button', { name: 'Yeni məhsul' }).click()
  await page.getByLabel('SKU', { exact: true }).fill(sku)
  await page.getByLabel('Məhsulun adı').fill(name)
  await page.getByLabel('Təsvir').fill('Kataloq və inventar inteqrasiyası üçün sınaq qeydi.')
  await page.getByLabel('Qiymət (AZN)').fill('21,90')
  const creation = page.waitForResponse(response => response.url().endsWith('/api/ops/catalog/products') && response.request().method() === 'POST')
  await page.getByRole('button', { name: 'Məhsulu saxla' }).click()
  const created = await creation
  expect(created.status()).toBe(201)
  const { id } = await created.json() as { id: string }

  await page.getByRole('link', { name: 'Stok', exact: true }).click()
  await page.getByRole('button', { name: 'İlkin stok əlavə et' }).click()
  await page.getByRole('searchbox').fill(sku)
  await page.getByRole('button', { name: new RegExp(sku) }).click()
  await page.getByLabel('Miqdar dəyişikliyi').fill('3')
  await page.getByLabel('Səbəb', { exact: true }).fill('İlkin brauzer sınağı.')
  await page.getByRole('button', { name: 'Düzəlişə bax' }).click()
  await page.getByRole('button', { name: 'Düzəlişi təsdiqlə' }).click()
  await expect(page.getByText('Stok yeniləndi. Mövcud miqdar: 3', { exact: false })).toBeVisible()

  await page.getByRole('link', { name: 'Kataloq', exact: true }).click()
  await page.getByRole('searchbox').fill(sku)
  await page.getByRole('button', { name: `${name} məhsulunu redaktə et` }).click()
  await page.getByLabel('Açıq kataloqda göstər').uncheck()
  await page.getByRole('button', { name: 'Məhsulu saxla' }).click()
  await expect(page.getByRole('row').filter({ hasText: name }).getByRole('cell', { name: 'Passiv', exact: true })).toBeVisible()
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
    await expect(page.getByRole('heading', { name: 'Bərpa əməliyyatı' })).toBeVisible()
    await page.getByLabel('Təkrar icranın səbəbi').fill('İnventar xidməti yenidən başladılır.')
    const retry = page.waitForResponse(response => response.url().endsWith('/retry') && response.request().method() === 'POST')
    await page.getByRole('button', { name: 'Təkrar icra et', exact: true }).click()
    expect((await retry).status()).toBe(202)
    await expect(page.getByText('Təkrar icra sorğusu qəbul edildi.')).toBeVisible()
    expect(await status()).toBe('Compensating')
  } finally {
    controlService('start')
    controlService('start', 'inventory')
  }
  await expect.poll(async () => (
    await (await request.get(`${api}/orders/${id}`, { headers: customer })).json()
  ).status, { timeout: 35_000 }).toBe('Failed')
})
