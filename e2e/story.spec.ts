import { test, expect } from '@playwright/test'

test.describe('touch navigation', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } })
  test('selection survives taps, rotation and the desktop breakpoint', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: /FY 2023–24 Revenue/ }).tap()
    await page.locator('nav').getByText('Timeline').tap()
    await expect(page.locator('#detail-2023')).toBeInViewport()
    await page.getByText('View filing S1239').tap()
    await expect(page.locator('dialog pre')).toContainText('8.91')
    await page.getByRole('button', { name: 'Close' }).tap()
    for (const width of [812, 940, 941, 1280, 375]) {
      await page.setViewportSize({ width, height: width === 812 ? 375 : 812 })
      await expect(page.locator('.profit [aria-pressed=true]')).toHaveAccessibleName(/2023–24/)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
    await page.locator('nav').getByText('Financials').tap()
    await page.getByRole('button', { name: 'Table', exact: true }).tap()
    await expect(page.locator('.chosen')).toContainText('8.91')
    await page.locator('nav').getByText('Data quality').tap()
    await expect(page.locator('.finding')).toHaveCount(7)
  })
})

for (const width of [320, 390, 768, 1024, 1374]) {
  test('company story at ' + width, async ({ page }, testInfo) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    await expect(page.locator('h1')).toContainText('Tarangini')
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: testInfo.outputPath('page-' + width + '.png'), fullPage: true })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
    await expect(page.locator('.event')).toHaveCount(9)
    await expect(page.locator('.profit .loss')).toHaveCount(2)
    await expect(page.locator('.bar.hatch')).toHaveCount(2)
    await expect(page.locator('.summary')).toContainText('76.3%')
    await page.getByRole('button', { name: /FY 2021–22 Revenue/ }).click()
    await expect(page.locator('#year-2021')).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('#detail-2021')).toContainText('S1171')
    await page.getByText('View filing S1166').click()
    await expect(page.getByRole('dialog')).toContainText('402.9')
    await page.keyboard.press('Escape')
    await page.locator('#year-2020').click()
    await expect(page.locator('.profit [aria-pressed=true]')).toHaveAccessibleName(/2020–21/)
    await expect(page.locator('#detail-2020')).toContainText('Farah Khan')
    if (width <= 940) {
      await page.getByRole('button', { name: 'Financials' }).click()
      await expect(page.locator('#financials h2')).toBeInViewport()
      await page.getByRole('button', { name: 'Timeline' }).click()
      await expect(page.locator('#detail-2020')).toBeInViewport()
      await expect(page.locator('nav')).toBeInViewport()
    }
    await page.getByRole('button', { name: 'Table', exact: true }).click()
    await expect(page.locator('tbody tr')).toHaveCount(9)
    await page.locator('tbody button').first().click()
    await expect(page.locator('#detail-2024')).toContainText('S1266')
    await page.locator('#financials .text-link').click()
    await expect(page.locator('.finding')).toHaveCount(7)
    await expect(page.locator('.comparison')).toBeVisible()
    expect(await page.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
    await page.screenshot({
      path: testInfo.outputPath('quality-' + width + '.png'),
      animations: 'disabled',
    })
    await page.getByText('Duplicate filing', { exact: false }).first().click()
    await page.getByText('Source row 8').click()
    await expect(page.locator('dialog')).toContainText('214.7')
    await page.getByRole('button', { name: 'Close' }).click()
    await page.goto('/#fy-2019')
    await expect(page.locator('#detail-2019')).toContainText('Sample Bank')
    await page.reload()
    await expect(page.locator('#detail-2019')).toContainText('Sample Bank')
    await page.getByRole('button', { name: /FY 2023–24 Profit/ }).press('Enter')
    await expect(page.locator('#detail-2023')).toContainText('S1239')
    await expect(page).toHaveURL(/#fy-2023$/)
    if (width === 390) {
      await page.locator('nav').getByText('Data quality').click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.keyboard.press('Escape')
    }
    expect(errors).toEqual([])
  })
}
