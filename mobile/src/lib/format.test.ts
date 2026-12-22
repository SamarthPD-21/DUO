import test from 'node:test'
import assert from 'node:assert/strict'
import { dateIn, addDays, clock, daysBetween, greeting, longDate, minutesLabel, mondayOf, normalizeServer, uuid } from './format.ts'

test('dates', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(mondayOf('2026-12-16'), '2026-12-14')
  assert.equal(mondayOf('2026-12-20'), '2026-12-14')
  assert.equal(mondayOf('2026-12-14'), '2026-12-14')
  assert.equal(longDate('2026-12-16'), 'Wed, 16 Dec')
  assert.equal(daysBetween('2026-12-16', '2027-01-01'), 16)
  assert.equal(dateIn('Asia/Kolkata', Date.parse('2026-12-16T19:00:00Z')), '2026-12-17')
})

test('labels', () => {
  assert.equal(clock(25 * 60000), '25:00')
  assert.equal(clock(61001), '01:02')
  assert.equal(clock(-5), '00:00')
  assert.equal(minutesLabel(45), '45m')
  assert.equal(minutesLabel(120), '2h')
  assert.equal(minutesLabel(135), '2h 15m')
  assert.equal(greeting(9), 'Good morning')
  assert.equal(greeting(20), 'Good evening')
})

test('server address and ids', () => {
  assert.equal(normalizeServer('duo.example.net/login'), 'https://duo.example.net')
  assert.equal(normalizeServer('http://127.0.0.1:3100'), 'http://127.0.0.1:3100')
  assert.equal(normalizeServer('ftp://x'), null)
  assert.equal(normalizeServer('  '), null)
  assert.match(uuid(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
})
