import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeStats, commitType } from '../src/stats.js'
import { aiToolsInCommit } from '../src/ai.js'
import { isNoise, languageOf } from '../src/languages.js'

/** @returns {import('../src/git.js').Commit} */
function commit(/** @type {Partial<import('../src/git.js').Commit> & {date: string}} */ c) {
  const [y, mo, d] = c.date.slice(0, 10).split('-').map(Number)
  return {
    hash: Math.random().toString(16).slice(2),
    repo: 'repo',
    authorName: 'Me',
    authorEmail: 'me@x.io',
    ts: Date.parse(c.date),
    day: c.date.slice(0, 10),
    hour: Number(c.date.slice(11, 13)),
    weekday: new Date(Date.UTC(y, mo - 1, d)).getUTCDay(),
    subject: 'update',
    body: '',
    coAuthors: [],
    files: [{ path: 'src/a.ts', add: 10, del: 2, binary: false }],
    ...c,
  }
}

const meta = { year: 2026, who: 'Me', mode: /** @type {const} */ ('me'), repoCount: 1 }

test('languages and noise', () => {
  assert.equal(languageOf('src/App.TSX'), 'TypeScript')
  assert.equal(languageOf('Dockerfile.dev'), 'Dockerfile')
  assert.equal(languageOf('LICENSE'), null)
  assert.ok(isNoise('web/package-lock.json'))
  assert.ok(isNoise('node_modules/x/index.js'))
  assert.ok(isNoise('public/app.min.js'))
  assert.ok(!isNoise('src/build.ts'))
})

test('commitType understands conventional commits, plain verbs and Chinese', () => {
  assert.equal(commitType('fix(api): handle null'), 'fix')
  assert.equal(commitType('feat!: drop node 16'), 'feat')
  assert.equal(commitType('Add dark mode'), 'feat')
  assert.equal(commitType('修复登录问题'), 'fix')
  assert.equal(commitType('Refactor parser'), 'refactor')
  assert.equal(commitType('asdf'), 'other')
})

test('aiToolsInCommit', () => {
  const c = commit({ date: '2026-01-01T10:00:00Z' })
  assert.deepEqual(aiToolsInCommit({ ...c, coAuthors: ['Claude <noreply@anthropic.com>'] }), ['Claude'])
  assert.deepEqual(aiToolsInCommit({ ...c, coAuthors: ['Copilot <175728472+Copilot@users.noreply.github.com>'] }), ['Copilot'])
  assert.deepEqual(aiToolsInCommit({ ...c, subject: 'aider: fix tests' }), ['Aider'])
  assert.deepEqual(aiToolsInCommit({ ...c, body: '🤖 Generated with [Claude Code](https://claude.com/claude-code)' }), ['Claude'])
  assert.deepEqual(aiToolsInCommit({ ...c, coAuthors: ['Sam <sam@x.io>'] }), [])
})

test('streaks, breaks, busiest day and latest night', () => {
  const commits = [
    commit({ date: '2026-01-05T10:00:00+08:00' }),
    commit({ date: '2026-01-06T10:00:00+08:00' }),
    commit({ date: '2026-01-07T10:00:00+08:00' }),
    commit({ date: '2026-01-07T23:10:00+08:00', subject: 'late' }),
    commit({ date: '2026-01-20T02:45:00+08:00', subject: 'very late' }),
    commit({ date: '2026-01-21T09:00:00+08:00' }),
  ].sort((a, b) => a.ts - b.ts)
  const s = computeStats(commits, meta)
  assert.equal(s.totals.commits, 6)
  assert.equal(s.totals.activeDays, 5)
  assert.deepEqual(s.streak, { days: 3, start: '2026-01-05', end: '2026-01-07' })
  assert.deepEqual(s.longestBreak, { days: 12, start: '2026-01-08', end: '2026-01-19' })
  assert.deepEqual(s.busiestDay, { day: '2026-01-07', commits: 2 })
  assert.equal(s.latestNight?.subject, 'very late')
  assert.equal(s.totals.additions, 60)
  assert.equal(s.languages[0].name, 'TypeScript')
})

test('lockfiles do not count as your lines', () => {
  const s = computeStats(
    [commit({ date: '2026-02-01T10:00:00Z', files: [{ path: 'package-lock.json', add: 9000, del: 0, binary: false }, { path: 'a.py', add: 5, del: 0, binary: false }] })],
    meta,
  )
  assert.equal(s.totals.additions, 5)
  assert.equal(s.totals.files, 1)
})

test('persona picks the strongest habit', () => {
  const commits = Array.from({ length: 30 }, (_, i) =>
    commit({ date: `2026-02-${String((i % 28) + 1).padStart(2, '0')}T0${i % 3}:15:00+08:00`, subject: 'fix: thing' }),
  )
  const s = computeStats(commits, meta)
  assert.equal(s.persona.primary, 'nightOwl')
  assert.ok(s.persona.badges.includes('firefighter'))
})

test('empty input does not throw', () => {
  const s = computeStats([], meta)
  assert.equal(s.totals.commits, 0)
  assert.equal(s.persona.primary, 'builder')
  assert.equal(s.firstCommit, null)
})
