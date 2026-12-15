import { test, expect, uniqueTitle, todayInAppTz } from './fixtures'

function plusDays(iso: string, days: number) {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

test.describe('v5 flows', () => {
  test('two people see progress, cheer, and acknowledge', async ({ samuPage, sansuPage }) => {
    const title = uniqueTitle('Shared task')
    await samuPage.goto('/')
    await samuPage.getByLabel('Add a task').fill(title)
    await samuPage.getByRole('button', { name: 'Add', exact: true }).click()
    const box = samuPage.getByRole('checkbox', { name: `Mark ${title} as done` })
    await expect(box).toBeVisible()
    await box.click()

    await expect(samuPage.getByText('Task done.')).toBeVisible()
    await expect(samuPage.getByRole('button', { name: 'Undo' })).toBeVisible()
    await expect(samuPage.getByRole('checkbox', { name: `Mark ${title} as done` })).toHaveCount(0)
    await samuPage.getByText('Done (1)').click()
    await expect(samuPage.getByRole('checkbox', { name: `Mark ${title} as not done` })).toBeVisible()

    await sansuPage.goto('/')
    await sansuPage.getByRole('button', { name: /Samu/ }).click()
    const dialog = sansuPage.getByRole('dialog', { name: /Samu today/ })
    await expect(dialog.getByText(title)).toBeVisible()
    await expect(dialog.getByText('Tasks done')).toBeVisible()
    const msg = uniqueTitle('Hi')
    await dialog.getByLabel('Say hi').fill(msg)
    await dialog.getByRole('button', { name: 'Send' }).click()
    await expect(dialog.getByText(msg)).toBeVisible()
    await dialog.getByLabel('Close').click()

    await samuPage.goto('/')
    await expect(samuPage.getByLabel(/unread messages/)).toBeVisible()
    await samuPage.getByRole('button', { name: /Sansu/ }).click()
    const samuDialog = samuPage.getByRole('dialog', { name: /Sansu today/ })
    await expect(samuDialog.getByText(msg)).toBeVisible()
    await samuDialog.getByLabel('Close').click()
    await samuPage.reload()
    await expect(samuPage.getByLabel(/unread messages/)).toHaveCount(0)
  })

  test('task pin and move keeps destination and source clear', async ({ page }) => {
    const today = todayInAppTz()
    const yesterday = plusDays(today, -1)
    const tomorrow = plusDays(today, 1)
    const title = uniqueTitle('Move me')

    await page.goto(`/?date=${yesterday}`)
    await page.getByLabel('Add a task').fill(title)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByRole('button', { name: title }).first()).toBeVisible()

    await page.goto('/')
    await expect(page.getByRole('button', { name: `From yesterday` })).toBeVisible()
    await page.getByRole('button', { name: /From yesterday/ }).click()
    const carry = page.getByRole('dialog', { name: 'From yesterday' })
    await carry.getByLabel(title).check()
    await carry.getByRole('button', { name: 'Move to today' }).click()
    await expect(page.getByRole('checkbox', { name: `Mark ${title} as done` })).toBeVisible()

    await page.getByRole('button', { name: title }).first().click()
    const details = page.getByRole('dialog', { name: 'Task details' })
    await details.getByLabel('Pin as first').check()
    await details.getByLabel('Date', { exact: true }).fill(tomorrow)
    await details.getByRole('button', { name: 'Save changes' }).click()

    await expect(page.getByRole('checkbox', { name: `Mark ${title} as done` })).toHaveCount(0)
    await page.goto(`/?date=${tomorrow}`)
    await expect(page.getByRole('checkbox', { name: `Mark ${title} as done` })).toBeVisible()
    await expect(page.getByText('First').first()).toBeVisible()
    await page.goto(`/?date=${yesterday}`)
    await expect(page.getByRole('checkbox', { name: `Mark ${title} as done` })).toHaveCount(0)
  })

  test('focus timer keeps running state after reload', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Focus', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Focus' })
    await dialog.getByRole('spinbutton', { name: 'Minutes', exact: true }).fill('25')
    await dialog.getByRole('button', { name: 'Start focus' }).click()
    await expect(dialog.getByText('Running')).toBeVisible()
    await expect(dialog.getByText(/\d{2}:\d{2}/)).toBeVisible()

    await page.reload()
    await page.getByRole('button', { name: 'Focus', exact: true }).click()
    const dialog2 = page.getByRole('dialog', { name: 'Focus' })
    await expect(dialog2.getByText('Running')).toBeVisible()
    await expect(dialog2.getByRole('button', { name: 'Pause' })).toBeVisible()
    await expect(dialog2.getByRole('button', { name: 'Save minutes' })).toBeVisible()
  })

  test('practice settings and manual log', async ({ page }) => {
    await page.goto('/practice')
    await page.getByRole('button', { name: 'Handles and target' }).click()
    const settings = page.getByRole('dialog', { name: 'Handles and target' })
    await settings.getByLabel('Daily target').fill('4')
    await settings.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText(/of 4 solved/)).toBeVisible()

    const title = uniqueTitle('Logged problem')
    await page.getByRole('button', { name: 'Log problem' }).click()
    const log = page.getByRole('dialog', { name: 'Log problem' })
    await log.getByLabel('Title').fill(title)
    await log.getByLabel('Platform').selectOption('leetcode')
    await log.getByLabel('Difficulty').selectOption('easy')
    await log.getByRole('button', { name: 'Save problem' }).click()
    await expect(page.getByText(title)).toBeVisible()
  })

  test('week block class deadline goal note', async ({ page }) => {
    await page.goto('/week')
    await expect(page.getByRole('heading', { name: 'Week' })).toBeVisible()

    await page.getByRole('button', { name: 'Add block' }).click()
    const block = page.getByRole('dialog', { name: 'Add block' })
    const blockTitle = uniqueTitle('Block')
    await block.getByLabel('Title').fill(blockTitle)
    await block.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText(blockTitle)).toBeVisible()

    const classes = page.locator('details', { hasText: 'Classes' })
    await classes.locator('summary').click()
    await classes.getByRole('button', { name: 'Add class' }).click()
    const cls = page.getByRole('dialog', { name: 'Add class' })
    await cls.getByLabel('Title').fill(uniqueTitle('Class'))
    await cls.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    const deadlines = page.locator('details', { hasText: 'Deadlines' })
    await deadlines.locator('summary').click()
    await deadlines.getByRole('button', { name: 'Add deadline' }).click()
    const dl = page.getByRole('dialog', { name: 'Add deadline' })
    const dlTitle = uniqueTitle('Deadline')
    await dl.getByLabel('Title').fill(dlTitle)
    await dl.getByLabel('Date', { exact: true }).fill(todayInAppTz())
    await dl.getByLabel('Estimated date').check()
    await dl.getByRole('button', { name: 'Save' }).click()
    await expect(deadlines.getByText(dlTitle)).toBeVisible()
    await expect(deadlines.getByText('(estimated)')).toBeVisible()

    const goals = page.locator('details', { hasText: 'Goals' })
    await goals.locator('summary').click()
    await goals.getByRole('button', { name: 'Add goal' }).click()
    const goal = page.getByRole('dialog', { name: 'Add goal' })
    const goalTitle = uniqueTitle('Goal')
    await goal.getByLabel('Title').fill(goalTitle)
    await goal.getByRole('button', { name: 'Save' }).click()
    await expect(goals.getByText(goalTitle)).toBeVisible()

    const notes = page.locator('details', { hasText: 'Shared notes' })
    await notes.locator('summary').click()
    await notes.getByRole('button', { name: 'Add note' }).click()
    const note = page.getByRole('dialog', { name: 'Add note' })
    const noteTitle = uniqueTitle('Note')
    await note.getByLabel('Title').fill(noteTitle)
    await note.getByLabel('Body').fill('Hello')
    await note.getByRole('button', { name: 'Save' }).click()
    await expect(notes.getByText(noteTitle)).toBeVisible()
  })
})

test.describe('layout and motion', () => {
  test.use({ viewport: { width: 360, height: 740 } })

  test('no sideways scroll on signed-in views', async ({ page }) => {
    for (const path of ['/', '/practice', '/week']) {
      await page.goto(path)
      const overflow = await page.evaluate(() => {
        const el = document.documentElement
        return { sw: el.scrollWidth, cw: el.clientWidth }
      })
      expect(overflow.sw - overflow.cw, `overflow on ${path}`).toBeLessThanOrEqual(1)
    }
  })
})

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('reduced motion keeps task and cheer flows usable', async ({ samuPage, sansuPage }) => {
    await samuPage.goto('/')
    const title = uniqueTitle('Reduced motion task')
    await samuPage.getByLabel('Add a task').fill(title)
    await samuPage.getByRole('button', { name: 'Add', exact: true }).click()
    const box = samuPage.getByRole('checkbox', { name: `Mark ${title} as done` })
    await expect(box).toBeVisible()
    await box.click()
    await expect(samuPage.getByText('Task done.')).toBeVisible()
    await expect(samuPage.getByRole('button', { name: 'Undo' })).toBeVisible()

    await sansuPage.goto('/')
    await sansuPage.getByRole('button', { name: /Samu/ }).click()
    const dialog = sansuPage.getByRole('dialog', { name: /Samu today/ })
    const msg = uniqueTitle('Calm hi')
    await dialog.getByLabel('Say hi').fill(msg)
    await dialog.getByRole('button', { name: 'Send' }).click()
    await expect(dialog.getByText(msg)).toBeVisible()
  })

  test('both done celebration appears under reduced motion', async ({ samuPage, sansuPage }) => {
    const today = todayInAppTz()
    const a = uniqueTitle('Both A')
    const b = uniqueTitle('Both B')

    async function clearOpen(page: import('@playwright/test').Page) {
      for (let i = 0; i < 40; i++) {
        const open = page.getByRole('checkbox', { name: /Mark .* as done/ })
        const n = await open.count()
        if (n === 0) return
        await open.first().click()
        await expect(open).toHaveCount(n - 1)
      }
    }

    await samuPage.goto(`/?date=${today}`)
    await samuPage.getByLabel('Add a task').fill(a)
    await samuPage.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(samuPage.getByRole('checkbox', { name: `Mark ${a} as done` })).toBeVisible()
    await clearOpen(samuPage)

    await sansuPage.goto(`/?date=${today}`)
    await sansuPage.getByLabel('Add a task').fill(b)
    await sansuPage.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(sansuPage.getByRole('checkbox', { name: `Mark ${b} as done` })).toBeVisible()
    await clearOpen(sansuPage)

    await sansuPage.evaluate((d) => localStorage.removeItem(`duo.both.${d}`), today)
    await sansuPage.goto(`/?date=${today}`)
    await expect(sansuPage.getByRole('status').filter({ hasText: 'You both did it today.' })).toBeVisible()
  })
})


test.describe('more v5 coverage', () => {
  test('carry moves task to today and removes it from yesterday', async ({ page }) => {
    const today = todayInAppTz()
    const yesterday = plusDays(today, -1)
    const title = uniqueTitle('Carry source')
    await page.goto(`/?date=${yesterday}`)
    await page.getByLabel('Add a task').fill(title)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByRole('button', { name: title }).first()).toBeVisible()

    await page.goto('/')
    await page.getByRole('button', { name: /From yesterday/ }).click()
    const carry = page.getByRole('dialog', { name: 'From yesterday' })
    await carry.getByLabel(title).check()
    await carry.getByRole('button', { name: 'Move to today' }).click()
    await expect(page.getByRole('checkbox', { name: `Mark ${title} as done` })).toBeVisible()

    await page.goto(`/?date=${yesterday}`)
    await expect(page.getByRole('button', { name: title })).toHaveCount(0)
  })

  test('future day is planning-only', async ({ page }) => {
    const tomorrow = plusDays(todayInAppTz(), 1)
    const title = uniqueTitle('Future')
    await page.goto(`/?date=${tomorrow}`)
    await page.getByLabel('Add a task').fill(title)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByText('Planning only for future days.')).toBeVisible()
    await expect(page.getByRole('checkbox', { name: `Mark ${title} as done` })).toBeDisabled()
  })

  test('disconnect handle asks for confirmation', async ({ page }) => {
    await page.goto('/practice')
    await page.getByRole('button', { name: 'Handles and target' }).click()
    const settings = page.getByRole('dialog', { name: 'Handles and target' })
    await settings.getByLabel('LeetCode handle').fill('someone')
    await settings.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('dialog', { name: 'Handles and target' })).toHaveCount(0)
    await expect(page.getByText('someone')).toBeVisible()

    await page.getByRole('button', { name: 'Handles and target' }).click()
    const settings2 = page.getByRole('dialog', { name: 'Handles and target' })
    await expect(settings2.getByLabel('LeetCode handle')).toHaveValue('someone')
    await settings2.getByLabel('LeetCode handle').fill('')
    await settings2.getByRole('button', { name: 'Save' }).click()
    await expect(settings2.getByText('Disconnect this handle?')).toBeVisible()
    await settings2.getByRole('button', { name: 'Cancel' }).click()
    await settings2.getByRole('button', { name: 'Save' }).click()
    await expect(settings2.getByText('Disconnect this handle?')).toBeVisible()
    await settings2.getByRole('button', { name: 'Disconnect', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Handles and target' })).toHaveCount(0)
    await expect(page.getByText('someone')).toHaveCount(0)
  })

  test('problem log delete updates the list', async ({ page }) => {
    const title = uniqueTitle('Delete me')
    await page.goto('/practice')
    await page.getByRole('button', { name: 'Log problem' }).click()
    const log = page.getByRole('dialog', { name: 'Log problem' })
    await log.getByLabel('Title').fill(title)
    await log.getByRole('button', { name: 'Save problem' }).click()
    await expect(page.getByText(title)).toBeVisible()

    await page.getByRole('button', { name: 'Open problem log' }).click()
    const sheet = page.getByRole('dialog', { name: 'Problem log' })
    await expect(sheet.getByText(title)).toBeVisible()
    await sheet.getByRole('button', { name: 'Delete' }).first().click()
    await expect(sheet.getByText(title)).toHaveCount(0)
  })
})
