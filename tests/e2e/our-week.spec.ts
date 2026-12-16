import { E2E } from '../../playwright.config'
import { expect, plusDays, test, todayInAppTz } from './fixtures'

test('our week charts both people and supports keyboard selection', async ({ page, samuApi, sansuApi }) => {
  const headers = { origin: E2E.baseURL }
  const today = todayInAppTz()
  const yesterday = plusDays(today, -1)
  const entries = await Promise.all([samuApi, sansuApi].map(async (api, index) => {
    const response = await api.post('/api/focus', {
      headers,
      data: { date: yesterday, minutes: 23 + index, trackId: null, taskId: null, note: '', requestId: crypto.randomUUID() },
    })
    expect(response.status()).toBe(201)
    return { api, id: ((await response.json()) as { id: number }).id }
  }))

  try {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    const chart = page.getByRole('region', { name: 'Our week' })
    await expect(chart.getByRole('button', { name: 'Tasks done' })).toHaveAttribute('aria-pressed', 'true')
    const entry = await page.getByRole('textbox', { name: 'Add a task' }).boundingBox()
    const graph = await chart.boundingBox()
    expect(entry && graph && entry.y + entry.height < graph.y).toBe(true)
    await chart.getByRole('button', { name: 'Focus minutes' }).click()
    await expect(chart.getByText('You both made progress on 1 day this week.')).toBeVisible()
    const dayButtons = chart.getByRole('button', { name: /Samu \d+, Sansu \d+/ })
    await expect(dayButtons).toHaveCount(7)
    await dayButtons.last().focus()
    await page.keyboard.press('ArrowLeft')
    await expect(dayButtons.nth(5)).toBeFocused()
    await expect(chart.getByText(/Samu 23 · Sansu 24/)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(chart.getByText(/Samu 23 · Sansu 24/)).toHaveCount(0)
    await chart.getByText('View data table').click()
    await expect(chart.getByRole('table')).toBeVisible()
  } finally {
    await Promise.all(entries.map(({ api, id }) => api.delete(`/api/focus/${id}`, { headers })))
  }
})
