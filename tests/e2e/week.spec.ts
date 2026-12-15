import { test, expect, uniqueTitle } from './fixtures'

test('week page can add a note', async ({ page }) => {
  await page.goto('/week')
  await expect(page.getByRole('heading', { name: 'Week' })).toBeVisible()
  const notes = page.locator('details', { hasText: 'Shared notes' })
  await notes.locator('summary').click()
  await notes.getByRole('button', { name: 'Add note' }).click()
  const title = uniqueTitle('Note')
  await page.getByLabel('Title').fill(title)
  await page.getByLabel('Body').fill('Remember this.')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(notes.getByText(title)).toBeVisible()
})
