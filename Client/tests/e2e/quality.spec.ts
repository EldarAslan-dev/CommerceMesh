import { expect, test } from '@playwright/test'
import { inspect } from './fixtures'

test('anonymous visitors reach sign-in without loading operator modules', async ({ page }) => {
  const scripts: string[] = []
  page.on('request', request => {
    if (request.resourceType() === 'script') scripts.push(new URL(request.url()).pathname)
  })
  await page.goto('/ops/sagas')
  await expect(page).toHaveURL(/\/login\?returnTo=/)
  await expect(page.getByRole('heading', { name: 'Hesaba daxil olun' })).toBeVisible()
  expect(scripts.some(path => /\/(AppLayout|SagasPage|SagaDetailPage|useOperatorOrders)-/.test(path))).toBe(false)
})

test('delayed and failed lazy pages have accessible recovery and empty states', async ({ page }) => {
  let release = () => {}
  const waiting = new Promise<void>(resolve => { release = resolve })
  const cartChunk = /\/assets\/CartPage-[\w-]+\.js$/
  await page.route(cartChunk, async route => {
    await waiting
    await route.continue()
  })
  try {
    await page.goto('/cart', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('status')).toContainText('Yüklənir')
    await expect(page.getByRole('navigation', { name: 'Mağaza menyusu' })).toBeVisible()
    await inspect(page, 'route-loading', false, true)
  } finally {
    release()
  }
  await expect(page.getByRole('heading', { name: 'Səbət boşdur' })).toBeVisible()
  await inspect(page, 'empty-cart', false, true)
  await page.goto('/register')
  await expect(page.getByRole('heading', { name: 'Hesab yaradın' })).toBeVisible()
  await inspect(page, 'registration', false, true)
  await page.goto('/unrecognized-audit-path')
  await expect(page.getByRole('heading', { name: 'Səhifə tapılmadı' })).toBeVisible()
  await inspect(page, 'not-found', false, true)

  await page.unroute(cartChunk)
  await page.route(cartChunk, route => route.abort('connectionreset'))
  await page.goto('/cart', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Səhifə yüklənmədi' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Kataloqa qayıt' })).toBeVisible()
  await inspect(page, 'route-error', false, true)
  await page.unroute(cartChunk)
  await page.getByRole('button', { name: 'Yenidən yüklə' }).click()
  await expect(page.getByRole('heading', { name: 'Səbət boşdur' })).toBeVisible()
})
