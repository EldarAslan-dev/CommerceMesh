import { expect, test } from '@playwright/test'
import { customerEmail, inspect, uiLogin, uiRegister } from './fixtures'

test('anonymous visitors reach sign-in without loading operator modules or GSAP', async ({ page }) => {
  const scripts: string[] = []
  page.on('request', request => {
    if (request.resourceType() === 'script') scripts.push(new URL(request.url()).pathname)
  })
  await page.goto('/ops/sagas')
  await expect(page).toHaveURL(/\/login\?returnTo=/)
  await expect(page.getByTestId('login-heading')).toBeVisible()
  expect(scripts.some(path => /\/(AppLayout|SagasPage|SagaDetailPage|useOperatorOrders|operator-|gsap)-/.test(path))).toBe(false)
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
    await expect(page.getByRole('status')).toBeVisible()
    await expect(page.getByRole('navigation')).toBeVisible()
    await inspect(page, 'route-loading', false, true)
  } finally {
    release()
  }
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible()
  await inspect(page, 'empty-cart', false, true)

  await page.goto('/register')
  await expect(page.getByTestId('register-heading')).toBeVisible()
  await inspect(page, 'registration', false, true)

  await page.goto('/unrecognized-audit-path')
  await expect(page.getByTestId('not-found-page')).toBeVisible()
  await inspect(page, 'not-found', false, true)

  await page.unroute(cartChunk)
  await page.route(cartChunk, route => route.abort('connectionreset'))
  await page.goto('/cart', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('route-error-page')).toBeVisible()
  await inspect(page, 'route-error', false, true)
  await page.unroute(cartChunk)
  await page.getByTestId('route-error-page').getByRole('button').click()
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible()
})

test('bilingual en/az switching persists across reload and passes a11y for both roles', async ({ page }) => {
  // Default is strictly English (no browser auto-detection)
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByTestId('home-cta-catalog')).toHaveText(/Explore catalog/i)

  // Switch to Azerbaijani and verify persistence across reload
  await page.getByTestId('lang-az').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'az')
  await expect(page.getByTestId('home-cta-catalog')).toHaveText(/Kataloqa bax/i)
  await inspect(page, 'home-az', true)

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'az')
  await expect(page.getByTestId('home-cta-catalog')).toHaveText(/Kataloqa bax/i)

  // Customer catalog & registration in Azerbaijani
  await page.goto('/catalog')
  await expect(page.getByRole('heading', { level: 1, name: 'Məhsul kataloqu' })).toBeVisible()
  await inspect(page, 'storefront-az', true)
  await uiRegister(page, customerEmail())
  await expect(page.locator('article .product-add').first()).toBeVisible()
  await page.getByTestId('nav-signout').click()

  // Operator console in Azerbaijani (with axe check + screenshot)
  await uiLogin(page, '/ops/sagas')
  await expect(page.getByRole('heading', { name: 'Saga nəzarəti' })).toBeVisible()
  await inspect(page, 'operator-dashboard-az', true)

  // Switch back to English inside Operator Console
  await page.getByTestId('lang-en').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { name: 'Saga control' })).toBeVisible()
})

test('reduced motion skips GSAP creation and normal motion cleans up ScrollTriggers on navigation', async ({ page }) => {
  // 1. Reduced motion: GSAP ScrollTriggers must NOT be created even after scrolling
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.evaluate(() => window.scrollTo(0, 480))
  await page.waitForTimeout(350)
  const reducedCount = await page.evaluate(() => window.__commercemeshScrollTriggerCount?.() ?? 0)
  expect(reducedCount).toBe(0)

  // 2. Normal motion: GSAP ScrollTrigger loads on scroll and cleans up to 0 on route change
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await page.evaluate(() => window.scrollTo(0, 480))
  await expect.poll(async () => page.evaluate(() => window.__commercemeshScrollTriggerCount?.() ?? 0)).toBeGreaterThan(0)

  await page.getByTestId('home-cta-catalog').click()
  await expect(page).toHaveURL(/\/catalog$/)
  await expect(page.locator('#catalog-heading')).toBeVisible()
  await expect.poll(async () => page.evaluate(() => window.__commercemeshScrollTriggerCount?.() ?? 0)).toBe(0)
})

test('pseudo-locale +40% stress mode and mobile touch targets hold without overflow', async ({ page }) => {
  await page.goto('/?pseudo=1')
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }

  // Verify primary interactive mobile touch targets >= 44px on storefront at 390px
  await page.goto('/catalog')
  await page.setViewportSize({ width: 390, height: 844 })
  const smallTargets = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('header a, header button, main button, main a.button'))
    return els
      .map((el) => {
        const rect = el.getBoundingClientRect()
        return { text: (el.textContent || el.getAttribute('aria-label') || '').trim(), h: Math.round(rect.height), w: Math.round(rect.width) }
      })
      .filter((item) => item.w > 0 && item.h > 0 && (item.h < 44 || item.w < 44))
  })
  expect(smallTargets).toEqual([])

  // Operator narrow-width stacked cards and pseudo-locale overflow check
  await page.evaluate(() => window.localStorage.setItem('commercemesh.pseudo', '1'))
  await uiLogin(page, '/ops/sagas')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await expect(page.locator('.ops-mobile-cards')).toBeVisible()
  await page.evaluate(() => window.localStorage.removeItem('commercemesh.pseudo'))
})
