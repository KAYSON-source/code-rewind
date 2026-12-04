// A coding "persona" for the year, picked from the habits in the stats.
// Each badge has a threshold; the persona is the badge you beat by the widest margin.

import { AI_LOGS } from './ai.js'

/**
 * @param {any} s  stats object being built in computeStats
 * @returns {{ primary: string, badges: string[] }}
 */
export function pickPersona(s) {
  const commits = s.totals.commits
  if (commits < 5) return { primary: 'builder', badges: [] }

  const lines = s.totals.additions + s.totals.deletions
  const avgLines = lines / commits
  const early = s.byHour.slice(5, 9).reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0) / commits
  const fixShare = (s.messages.types.fix ?? 0) / commits
  const aiSessions = AI_LOGS.reduce((n, [key]) => n + (s.ai[key]?.sessions ?? 0), 0)
  const elapsed = elapsedDays(s.year)
  const daily = s.totals.activeDays / Math.max(1, elapsed)

  /** @type {[string, number][]} badge, ratio over its threshold (>= 1 means earned) */
  const scores = [
    ['nightOwl', s.dayparts.night / 0.25],
    ['earlyBird', early / 0.2],
    ['weekendWarrior', s.weekendShare / 0.35],
    ['marathoner', s.streak.days / 21],
    ['dailyDriver', daily / 0.6],
    ['cleaner', commits >= 20 && s.totals.additions > 0 ? s.totals.deletions / s.totals.additions : 0],
    ['firefighter', fixShare / 0.3],
    ['polyglot', s.totals.languages / 6],
    ['architect', avgLines / 250],
    ['sniper', commits >= 50 && avgLines > 0 ? 25 / avgLines : 0],
    ['aiPilot', Math.max(s.ai.coAuthoredShare / 0.25, aiSessions / 200)],
    ['novelist', s.messages.avgLength / 60],
    ['emojiArtist', s.messages.emoji / commits / 0.3],
  ]
  const earned = scores.filter(([, r]) => r >= 1).sort((a, b) => b[1] - a[1])
  return {
    primary: earned[0]?.[0] ?? 'builder',
    badges: earned.slice(0, 4).map(([k]) => k),
  }
}

/** Days of `year` that have happened so far (all of them, for past years). */
export function elapsedDays(/** @type {number} */ year) {
  const now = new Date()
  const start = Date.UTC(year, 0, 1)
  const end = Date.UTC(year + 1, 0, 1)
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) + 86400000
  return Math.round((Math.min(end, Math.max(start, today)) - start) / 86400000)
}
