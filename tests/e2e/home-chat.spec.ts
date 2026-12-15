import { expect, test, uniqueTitle } from './fixtures'

test('both people can send and receive the same home chat on phones', async ({ samuPage, sansuPage }) => {
  for (const page of [samuPage, sansuPage]) {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('/')
    await page.getByRole('button', { name: 'Open chat' }).click()
    await expect(page.getByRole('log', { name: 'Chat messages' })).toBeVisible()
  }

  const message = uniqueTitle('Coffee after practice?')
  const reply = uniqueTitle('Yes, save me a seat')
  const samuLog = samuPage.getByRole('log', { name: 'Chat messages' })
  const sansuLog = sansuPage.getByRole('log', { name: 'Chat messages' })
  const draft = sansuPage.getByRole('textbox', { name: 'Chat message' })
  await draft.fill(reply)

  await samuPage.getByRole('textbox', { name: 'Chat message' }).fill(message)
  await samuPage.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(samuLog.getByText(message)).toBeVisible()
  await expect(sansuLog.getByText(message)).toBeVisible()
  await expect(draft).toHaveValue(reply)
  await expect(samuLog.getByRole('article').filter({ hasText: message })).toContainText('Seen')

  await sansuPage.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(samuLog.getByText(reply)).toBeVisible()
  expect(await samuPage.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)

  await samuPage.reload()
  await samuPage.getByRole('button', { name: 'Open chat' }).click()
  await expect(samuLog.getByText(reply)).toBeVisible()
})
