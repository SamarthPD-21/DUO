import { test, expect, storageStateFor } from './fixtures'

test('login page signs in and shows lock warning', async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  const page = await context.newPage()
  await page.goto('/login')
  await expect(page.getByText('Your password opens your planner')).toBeVisible()
  await expect(page.getByText('A mistake pauses new sign-ins for 15 minutes.')).toBeVisible()

  await page.getByRole('textbox', { name: 'Password' }).fill('samu-e2e-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await context.close()
})

test('old bookmark redirects to planner routes', async ({ browser }) => {
  const context = await browser.newContext({ storageState: storageStateFor('samu') })
  const page = await context.newPage()
  await page.goto('/goals')
  await expect(page).toHaveURL(/\/week$/)
  await expect(page.getByRole('heading', { name: 'Week' })).toBeVisible()
  await context.close()
})
