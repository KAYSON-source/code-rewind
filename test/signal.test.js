import test from 'node:test'
import assert from 'node:assert/strict'
import { activityWindow, series, terrain } from '../web/public/signal.js'

test('a leap day stays aligned with its count and the peak marker', () => {
  const days = series({ year: 2024, daily: { '2024-02-29': 8, '2024-03-01': 4 } })
  assert.equal(days.length, 366)
  const model = terrain(days)
  assert.equal(model.peak, 59)
  assert.deepEqual(days[model.peak], { day: '2024-02-29', n: 8 })
  assert.equal(days[60].n, 4)
  assert.equal(days.at(-1).day, '2024-12-31')
})

test('a short activity window preserves exact daily counts at either year boundary', () => {
  for (const day of ['2026-01-01', '2026-12-31', '2026-06-17']) {
    const days = series({ year: 2026, daily: { [day]: 1 } })
    const zoom = activityWindow(days)
    const model = terrain(zoom)
    assert.equal(zoom.length, 21)
    assert.equal(zoom[model.peak].day, day)
    assert.equal(zoom.reduce((n, d) => n + d.n, 0), 1)
    assert.equal(Math.max(...model.profile), 1)
    assert.ok(model.profile.every(v => v >= 0 && v <= 1))
    assert.equal(days.length, 365)
  }
})

test('annual coverage and empty calendars keep the full time axis', () => {
  const days = series({ year: 2025, daily: { '2025-01-01': 8, '2025-09-21': 12 } })
  assert.equal(activityWindow(days).length, 365)
  const blank = series({ year: 2025, daily: {} })
  assert.equal(activityWindow(blank).length, 365)
  assert.ok(terrain(blank).profile.every(v => v === 0))
})
