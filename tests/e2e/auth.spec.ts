import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { E2E } from '../../playwright.config'
import { test, expect, storageStateFor } from './fixtures'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const signedOut = { storageState: { cookies: [], origins: [] } }

test('login page signs in and shows lock warning', async ({ browser }) => {
  const context = await browser.newContext(signedOut)
  const page = await context.newPage()
  await page.goto('/login')
  await expect(page.getByText('Your password opens your planner')).toBeVisible()
  await expect(page.getByText('A mistake pauses new sign-ins for 15 minutes.')).toBeVisible()

  await page.getByLabel('Password', { exact: true }).fill(E2E.passwords.samu)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await context.close()
})

test('signed-out login has no sideways scroll at 360px', async ({ browser }) => {
  const context = await browser.newContext({ ...signedOut, viewport: { width: 360, height: 740 } })
  const page = await context.newPage()
  await page.goto('/login')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible()
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)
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

// Runs last: a wrong password closes the site to signed-out visitors until the unlock command runs.
test('wrong password locks the site until the unlock command runs', async ({ browser, samuApi }) => {
  const dataDir = path.join(root, E2E.dataDir)
  expect(existsSync(path.join(dataDir, 'planner.db')), 'test database exists').toBe(true)

  const context = await browser.newContext(signedOut)
  const page = await context.newPage()
  const password = page.getByLabel('Password', { exact: true })
  const unavailable = page.getByText('This site is unavailable.')
  const attempt = async (value: string) => {
    await password.fill(value)
    const response = page.waitForResponse((r) => r.url().endsWith('/api/login'))
    await page.getByRole('button', { name: 'Sign in' }).click()
    return (await response).status()
  }

  await page.goto('/login')
  expect(await attempt('not-the-right-password')).toBe(403)
  await expect(unavailable).toBeVisible()
  await expect(password).toHaveCount(0)

  const blocked = await page.request.post('/api/login', {
    headers: { 'x-duo': '1', origin: E2E.baseURL },
    data: { password: E2E.passwords.samu },
  })
  expect(blocked.status(), 'the right password is refused while locked').toBe(403)
  expect(await blocked.json()).toMatchObject({ error: 'locked' })
  expect((await samuApi.get('/api/me')).status(), 'existing sessions keep working').toBe(200)

  const output = execFileSync(process.execPath, ['scripts/unlock.mjs'], {
    cwd: root,
    env: { ...process.env, DUO_DATA_DIR: dataDir },
    encoding: 'utf8',
  })
  expect(output).toContain('Unlock complete')

  await page.goto('/login')
  await expect(unavailable).toHaveCount(0)
  expect(await attempt(E2E.passwords.samu)).toBe(200)
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await context.close()
})
