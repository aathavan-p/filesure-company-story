import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const file = /\/filings-[^/]+\.json$/
function accounts(start: number, revenue: number | null, profit: number | null) {
  return {
    id: 'A' + start,
    form: 'Accounts',
    filed: start + 1 + '-10-01',
    financial_year: start + '-' + String(start + 1).slice(-2),
    revenue,
    profit,
    unit: 'rupees',
  }
}
async function load(page: Page, rows: unknown[], company = 'Example Industries') {
  await page.route(file, (route) => route.fulfill({ json: { company, filings: rows } }))
  await page.goto('/')
  await expect(page.locator('h1')).toHaveText(company)
  await page.evaluate(() => document.fonts.ready)
}
async function fits(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)
}
async function audit(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect
    .soft(results.violations.map((v) => [v.id, v.nodes[0]?.target, v.nodes[0]?.failureSummary]))
    .toEqual([])
}
for (const width of [320, 1374]) {
  test.describe(width + 'px', () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: width === 320 })
    test.beforeEach(({ page }) => {
      page.on('pageerror', (error) => {
        throw error
      })
    })
    test('empty company', async ({ page }, info) => {
      await load(page, [])
      await expect(page.getByRole('status')).toContainText('No filings supplied')
      await expect(page.locator('.summary, .bars, .event')).toHaveCount(0)
      await fits(page)
      await page.screenshot({ path: info.outputPath('empty.png') })
    })
    test('broken JSON, wrong schema, network failure and retry', async ({ page }, info) => {
      let attempt = 0
      await page.route(file, (route) => {
        const response = [
          { body: '{broken' },
          { json: { filings: 'wrong' } },
          { status: 503 },
          { json: { company: 'Recovered', filings: [accounts(2024, 100, 10)] } },
        ][attempt++]
        return route.fulfill(response!)
      })
      await page.goto('/')
      await expect(page.getByRole('alert')).toContainText('not valid JSON')
      await fits(page)
      await page.screenshot({ path: info.outputPath('invalid.png') })
      const retry = page.getByRole('button', { name: 'Try again' })
      await retry.click()
      await expect(page.getByRole('alert')).toContainText('company name')
      await retry.click()
      await expect(page.getByRole('alert')).toContainText('unavailable')
      await retry.click()
      await expect(page.locator('h1')).toHaveText('Recovered')
      await expect(page.locator('.metrics')).toContainText('10.00%')
      await expect(page.locator('.summary')).not.toContainText('grew')
      await fits(page)
    })
    test('unusable rows and source evidence', async ({ page }) => {
      await load(page, [{ id: { toString: 0 } }, null, {}, 'text', 42])
      await expect(page.getByRole('status')).toContainText('No usable filings')
      await page.getByText('Review filing notes').click()
      await expect(page.locator('.finding')).toHaveCount(5)
      await page.getByText('Source row 1').click()
      await expect(page.locator('pre').first()).toContainText('toString')
      await fits(page)
    })
    test('partial data, zero, loss and invalid dates', async ({ page }) => {
      await load(page, [
        null,
        { ...accounts(2020, 20, 0), filed: '31/02/2021' },
        accounts(2021, 0, -1),
        accounts(2022, 201, null),
      ])
      await expect(page.locator('.event')).toHaveCount(2)
      await expect(page.locator('.profit .loss')).toHaveCount(1)
      await expect(page.locator('.metrics')).toContainText('₹201')
      await expect(page.locator('.summary')).not.toContainText('Infinity')
      await page.getByRole('button', { name: 'Table', exact: true }).click()
      await expect(page.locator('tbody tr').last().locator('td')).toHaveText(['0', '−0.00001', '—'])
      await expect(page.locator('tbody tr').first().locator('td')).toHaveText(['0.00201', '—', '—'])
      await fits(page)
    })
    test('100 years, gaps, long names and extreme figures', async ({ page }, info) => {
      const rows = Array.from({ length: 100 }, (_, i) => accounts(1925 + i, 500000 + i, 1000))
      rows[99] = accounts(2024, 9000000000000000, 8000000000000000)
      rows.splice(50, 1)
      await load(page, rows, 'Example' + 'A'.repeat(1200))
      await expect(page.locator('.revenue .column')).toHaveCount(9)
      await expect(page.locator('.event')).toHaveCount(12)
      await fits(page)
      await page.screenshot({ path: info.outputPath('large.png') })
      await page.getByText('Show full name').click()
      await fits(page)
      await page.getByText('Shorten name').click()
      await page.getByLabel('Show year').selectOption('1975')
      await expect(page.locator('#year-1975')).toHaveAttribute('aria-expanded', 'true')
      await page.getByLabel('Timeline years').selectOption('8')
      await expect(page.locator('#year-1925')).toBeVisible()
      await page.getByRole('button', { name: 'Table', exact: true }).click()
      await expect(page.locator('tbody tr')).toHaveCount(100)
      await fits(page)
    })
    test('10,000 events in one year', async ({ page }, info) => {
      const rows = Array.from({ length: 10000 }, (_, i) => ({
        id: String(i),
        name: 'Director ' + i,
        form: 'Director joined',
        filed: '2023-05-01',
      }))
      rows[0]!.name = 'VeryLongName'.repeat(100)
      rows[0]!.id = '0'.repeat(800)
      await load(page, rows)
      await expect(page.locator('.event')).toContainText('10,000 director changes')
      await expect(page.locator('.no-data')).toHaveCount(2)
      await expect(page.locator('.detail .text-link')).toHaveCount(21)
      await fits(page)
      await page.screenshot({ path: info.outputPath('events.png'), fullPage: true })
      await page.locator('.detail .text-link').first().click()
      await expect(page.locator('dialog pre')).toContainText(rows[0]!.name)
      await page.keyboard.press('Escape')
      await page.getByRole('combobox', { name: 'Filings', exact: true }).selectOption('499')
      await expect(page.locator('.detail')).toContainText('Director 9999')
      await fits(page)
    })
    test('duplicate evidence and conflicting accounts remain inspectable', async ({ page }) => {
      const same = accounts(2021, 150000, 3000)
      await load(page, [
        ...Array(500).fill(same),
        accounts(2022, 200000, 4000),
        { ...accounts(2022, 201000, 4000), id: 'B' },
      ])
      await expect(page.locator('#year-2022')).toContainText('Accounts unresolved')
      await expect(page.locator('.summary')).toContainText('Accounts unavailable')
      await page.locator('#year-2021').click()
      await page.getByText('View filing A2021').click()
      await page.getByRole('combobox', { name: 'Source records' }).selectOption('99')
      await expect(page.locator('pre')).toHaveCount(5)
      await page.keyboard.press('Escape')
      await page.locator('#detail-2021 .text-link').last().click()
      await expect(page.locator('dialog')).toContainText('500 times')
      await page.getByRole('combobox', { name: 'Source records' }).selectOption('24')
      await expect(page.getByText('Source row 500')).toBeVisible()
      await fits(page)
    })
    test('accessible chart, table and dialog', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('.event')).toHaveCount(9)
      await audit(page)
      await page.getByRole('button', { name: 'Table', exact: true }).click()
      await audit(page)
      const opener = page.locator('#financials .text-link')
      await opener.click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await audit(page)
      await page.keyboard.press('Escape')
      await expect(opener).toBeFocused()
    })
  })
}
