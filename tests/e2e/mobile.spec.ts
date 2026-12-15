import { test, expect, uniqueTitle } from './fixtures'

test('mobile layout has no sideways scroll and can add a task', async ({ page }) => {
  await page.goto('/')
  const title = uniqueTitle('Mobile task')
  await page.getByLabel('Add a task').fill(title)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: `Mark ${title} as done` })).toBeVisible()
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)
})
