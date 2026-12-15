import { test, expect, uniqueTitle } from './fixtures'

test('practice page shows stats and can log a problem', async ({ page }) => {
  await page.goto('/practice')
  await expect(page.getByRole('heading', { name: 'Practice' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Today’s solves' })).toBeVisible()
  await page.getByRole('button', { name: 'Log problem' }).click()
  const title = uniqueTitle('Two Sum')
  await page.getByLabel('Title').fill(title)
  await page.getByLabel('Platform').selectOption('leetcode')
  await page.getByRole('button', { name: 'Save problem' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText(title)).toBeVisible()
})
