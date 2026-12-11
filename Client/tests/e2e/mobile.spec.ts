import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { customerEmail, seed, sendCheckout, uiLogin, uiRegister } from './fixtures'

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true })

const mobileViewports = [
  [320, 568], [360, 800], [375, 812], [390, 844], [393, 852], [412, 915],
  [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080], [844, 390],
]

async function auditMobile(page: Page) {
  const report = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(report.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([])
}

test('storefront navigation and photography fit the viewport matrix in both languages', async ({ page }) => {
  for (const locale of ['en', 'az']) {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.getByRole('button', { name: /open menu|menyunu aç/i }).click()
    const menu = page.getByRole('dialog')
    await menu.getByTestId(`lang-${locale}`).click()
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await auditMobile(page)
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(page.locator('.mobile-header-actions button')).toBeFocused()
    await page.locator('.mobile-dock a[href="/catalog"]').click()
    await page.getByRole('searchbox').fill('MESH-')
    await expect(page.locator(`[data-sku="${seed.sku}"]`)).toBeVisible()
    await page.locator('.catalog-sort select').selectOption('price-asc')
    await expect(page).toHaveURL(/sort=price-asc/)
    await page.getByRole('searchbox').blur()
    for (const [width, height] of mobileViewports) {
      await page.setViewportSize({ width, height })
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${locale} ${width} × ${height}`).toBeLessThanOrEqual(width)
      if (width < 681) {
        const columns = await page.locator('.product-grid').evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length)
        expect(columns).toBe(width <= 350 ? 1 : 2)
      }
    }
  }
})

test('customer selects a photographed product and completes checkout on mobile', async ({ page }) => {
  await uiRegister(page, customerEmail())
  const dock = page.locator('.mobile-dock')
  await expect(dock.locator('a[href="/orders"]')).toBeVisible()
  await page.getByRole('searchbox').fill(seed.sku)
  const card = page.locator(`[data-sku="${seed.sku}"]`)
  await card.getByRole('button', { name: /View details/ }).click()
  const details = page.getByRole('dialog')
  await expect(details.locator('img')).toBeVisible()
  await details.getByRole('button', { name: /Add to cart/i }).click()
  await expect(details.getByRole('status')).toContainText(/cart/i)
  await auditMobile(page)
  await details.getByRole('button', { name: 'Close' }).click()
  await expect(dock.getByRole('link', { name: 'Cart (1)' })).toBeVisible()
  await dock.getByRole('link', { name: 'Cart (1)' }).click()
  const line = page.locator('.cart-item')
  await expect(line.locator('img')).toBeVisible()
  await line.getByRole('button', { name: /increase/i }).click()
  await expect(dock.getByRole('link', { name: 'Cart (2)' })).toBeVisible()
  await line.getByRole('button', { name: /decrease/i }).click()
  await line.getByRole('button', { name: /remove/i }).click()
  await expect(dock.getByRole('link', { name: 'Cart (0)' })).toBeVisible()
  await dock.locator('a[href="/catalog"]').click()
  await page.getByRole('searchbox').fill(seed.sku)
  await page.getByTestId(`add-to-cart-${seed.sku}`).click()
  await dock.getByRole('link', { name: 'Cart (1)' }).click()
  await page.getByTestId('proceed-checkout').click()
  await expect(dock).toHaveCount(0)
  await expect(page.locator('.checkout-steps [aria-current="step"]')).toBeVisible()
  await auditMobile(page)
  const order = await sendCheckout(page, 'Success')
  await expect(page.locator('.tracking-panel')).toHaveAttribute('data-tone', 'success', { timeout: 25_000 })
  await expect(page.locator('.order-line-list img')).toBeVisible()
  await page.setViewportSize({ width: 320, height: 568 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.setViewportSize({ width: 390, height: 844 })
  await dock.locator('a[href="/orders"]').click()
  await expect(page.locator(`.customer-order-row[href="/orders/${order.id}"]`)).toBeVisible()
  await auditMobile(page)
})

test('operator opens event details without leaving the list and can reach stock and catalog editors', async ({ page }) => {
  await uiLogin(page, '/ops/events')
  const row = page.locator('.ops-event-row').first()
  await row.click()
  const inspector = page.getByRole('dialog')
  await expect(inspector.locator('.ops-key-values')).toBeVisible()
  await auditMobile(page)
  await page.keyboard.press('Escape')
  await expect(row).toBeFocused()
  for (const section of ['catalog', 'inventory']) {
    await page.getByTestId('ops-drawer-open').click()
    await page.getByRole('dialog').locator(`a[href="/ops/${section}"]`).click()
    await expect(page).toHaveURL(new RegExp(`/ops/${section}$`))
    await expect(page.locator('.ops-desktop-table')).toBeHidden()
    await page.locator('.ops-mobile-card button').first().click()
    await expect(page.locator('.ops-edit-split .ops-form')).toBeVisible()
    await auditMobile(page)
  }
})
