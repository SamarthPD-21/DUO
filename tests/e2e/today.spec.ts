import { test, expect, uniqueTitle } from './fixtures'

test('today flow: carry-over, add/edit/delete, intention, partner message, check-in, focus save', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  // Intention
  const mission = uniqueTitle('Mission')
  const dateOptions = page.locator('details', { hasText: 'Date options' })
  await dateOptions.getByText('Date options').click()
  await dateOptions.getByRole('button', { name: 'Set intention' }).click()
  await expect(dateOptions.getByRole('button', { name: 'Set intention' })).toBeHidden()
  await page.getByRole('textbox', { name: 'Intention' }).fill(mission)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText(mission)).toBeVisible()

  // Add task
  const title = uniqueTitle('Task')
  await page.getByLabel('Add a task').fill(title)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  const task = page.getByRole('checkbox', { name: `Mark ${title} as done` })
  await expect(task).toBeVisible()

  // Edit task
  await page.getByRole('button', { name: title, exact: false }).first().click()
  await page.getByLabel('Title').fill(`${title} edited`)
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByRole('checkbox', { name: `Mark ${title} edited as done` })).toBeVisible()

  // Partner message
  await page.getByRole('button', { name: /^Chat/ }).click()
  await page.getByRole('textbox', { name: 'Chat message' }).fill('Keep going.')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByText('Keep going.')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Back' }).click()

  // Check-in
  await dateOptions.getByText('Date options').click()
  await dateOptions.getByRole('button', { name: 'Check in', exact: true }).click()
  await page.getByLabel('Energy (1-5)').fill('4')
  await page.getByLabel('Mood (1-5)').fill('4')
  await page.getByLabel('Study hours').fill('2')
  await page.getByRole('button', { name: 'Save check-in' }).click()
  await page.getByRole('main').getByRole('button', { name: 'View check-in', exact: true }).click()
  await expect(page.getByLabel('Energy (1-5)')).toHaveValue('4')
  await expect(page.getByLabel('Mood (1-5)')).toHaveValue('4')
  await page.getByRole('dialog').getByLabel('Close').click()

  // Focus manual save
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  const focusDialog = page.getByRole('dialog', { name: 'Focus' })
  await focusDialog.getByText('Log manually').click()
  await focusDialog.locator('#manual-min').fill('25')
  await focusDialog.getByLabel('Note (optional)').fill('Deep work')
  await focusDialog.getByRole('button', { name: 'Save manual focus' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  const focusDialog2 = page.getByRole('dialog', { name: 'Focus' })
  await focusDialog2.getByText('Saved sessions').click()
  await expect(focusDialog2.getByText('25 min · Deep work')).toBeVisible()
  await focusDialog2.getByLabel('Close').click()

  // Delete task
  await page.getByRole('button', { name: `${title} edited`, exact: false }).first().click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('button', { name: 'Delete task' }).click()
  await expect(page.getByRole('checkbox', { name: `Mark ${title} edited as done` })).toHaveCount(0)
})
