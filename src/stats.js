// Turn a list of commits into the numbers the report shows.
// Pure functions only: no git, no file system, easy to test.

import { colorOf, isNoise, languageOf } from './languages.js'
import { AI_LOGS, aiToolsInCommit } from './ai.js'
import { elapsedDays, pickPersona } from './persona.js'

/** @typedef {import('./git.js').Commit} Commit */

const STOPWORDS = new Set(
  ('the a an and or of to in on for with from into by at as is are was be been it this that these those ' +
    'add adds added update updates updated fix fixes fixed remove removes removed use uses make makes ' +
    'feat chore docs refactor test tests style perf build ci wip merge branch pull request bump version ' +
    'not no new when if then so but via more some all can now also one two').split(' '),
)

const TYPE_RULES = /** @type {const} */ ([
  ['fix', /^(fix|bugfix|hotfix|修复|修正|解决)/i],
  ['feat', /^(feat|feature|add|implement|introduce|support|新增|添加|增加|实现|支持)/i],
  ['refactor', /^(refactor|restructure|rewrite|clean|tidy|重构|优化代码|整理)/i],
  ['docs', /^(docs?|readme|documentation|文档|注释)/i],
  ['test', /^(tests?|spec|测试)/i],
  ['perf', /^(perf|optimi[sz]e|speed|优化|性能)/i],
  ['style', /^(style|format|lint|prettier|格式)/i],
  ['chore', /^(chore|build|ci|deps?|bump|release|upgrade|config|配置|升级|发布)/i],
])

/** @param {string} subject */
export function commitType(subject) {
  const conv = /^(\w+)(\([^)]*\))?!?:\s/.exec(subject)
  const head = conv ? conv[1] : subject.trim()
  for (const [type, re] of TYPE_RULES) if (re.test(head)) return type
  return 'other'
}

/** @param {number} y */
function daysInYear(y) {
  return (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 86400000
}

/** @param {string} day YYYY-MM-DD */
function dayIndex(day) {
  const [y, m, d] = day.split('-').map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000)
}

/** @param {number} year @param {number} idx */
function dayFromIndex(year, idx) {
  return new Date(Date.UTC(year, 0, 1) + idx * 86400000).toISOString().slice(0, 10)
}

/** @param {Commit} c */
function minuteOf(c) {
  return Number(c.date.slice(14, 16)) || 0
}

/**
 * Lines a commit changed, ignoring lockfiles and generated code.
 * @param {Commit} c
 */
function commitLines(c) {
  let add = 0
  let del = 0
  for (const f of c.files) {
    if (f.binary || isNoise(f.path)) continue
    add += f.add
    del += f.del
  }
  return { add, del }
}

/** @param {string} s */
function countEmoji(s) {
  return (s.match(/\p{Extended_Pictographic}/gu) ?? []).length
}

/**
 * @param {Commit[]} commits  commits of one person (or team) in one year
 * @param {{ year: number, who: string, mode: 'me' | 'everyone', repoCount: number, ai?: any }} meta
 */
export function computeStats(commits, meta) {
  const { year } = meta
  const totalDays = daysInYear(year)

  /** @type {Record<string, number>} */ const daily = {}
  const byHour = new Array(24).fill(0)
  const byWeekday = new Array(7).fill(0)
  const byMonth = new Array(12).fill(0)
  const punchcard = Array.from({ length: 7 }, () => new Array(24).fill(0))
  /** @type {Map<string, number>} */ const langLines = new Map()
  /** @type {Map<string, {commits: number, add: number, del: number}>} */ const repos = new Map()
  /** @type {Map<string, {repo: string, path: string, commits: number}>} */ const files = new Map()
  /** @type {Set<string>} */ const touchedFiles = new Set()
  /** @type {Record<string, number>} */ const types = {}
  /** @type {Map<string, number>} */ const words = new Map()
  /** @type {Record<string, number>} */ const aiByTool = {}

  let additions = 0
  let deletions = 0
  let weekend = 0
  let emoji = 0
  let msgChars = 0
  let aiCommits = 0
  /** @type {{c: Commit, lines: number} | null} */ let biggest = null
  /** @type {{c: Commit, score: number} | null} */ let latest = null
  /** @type {Commit | null} */ let shortest = null

  for (const c of commits) {
    daily[c.day] = (daily[c.day] ?? 0) + 1
    byHour[c.hour]++
    byWeekday[c.weekday]++
    byMonth[Number(c.day.slice(5, 7)) - 1]++
    punchcard[c.weekday][c.hour]++
    if (c.weekday === 0 || c.weekday === 6) weekend++

    const { add, del } = commitLines(c)
    additions += add
    deletions += del
    if (!biggest || add + del > biggest.lines) biggest = { c, lines: add + del }

    const r = repos.get(c.repo) ?? { commits: 0, add: 0, del: 0 }
    r.commits++
    r.add += add
    r.del += del
    repos.set(c.repo, r)

    for (const f of c.files) {
      if (isNoise(f.path)) continue
      const key = `${c.repo}\0${f.path}`
      touchedFiles.add(key)
      const fe = files.get(key) ?? { repo: c.repo, path: f.path, commits: 0 }
      fe.commits++
      files.set(key, fe)
      if (f.binary) continue
      const lang = languageOf(f.path)
      if (lang) langLines.set(lang, (langLines.get(lang) ?? 0) + f.add + f.del)
    }

    // "Latest night": minutes past 18:00, wrapping so 03:00 beats 23:00. Before 05:00 counts as the night before.
    const mins = c.hour * 60 + minuteOf(c)
    const score = c.hour < 5 ? mins + 24 * 60 : c.hour >= 18 ? mins : -1
    if (score >= 0 && (!latest || score > latest.score)) latest = { c, score }

    const type = commitType(c.subject)
    types[type] = (types[type] ?? 0) + 1
    msgChars += [...c.subject].length
    emoji += countEmoji(c.subject)
    if (c.subject && (!shortest || [...c.subject].length < [...shortest.subject].length)) shortest = c
    const subjectText = c.subject.replace(/^(\w+)(\([^)]*\))?!?:\s*/, '').toLowerCase()
    for (const w of subjectText.match(/[a-z][a-z'-]{2,}/g) ?? []) {
      if (STOPWORDS.has(w)) continue
      words.set(w, (words.get(w) ?? 0) + 1)
    }

    const tools = aiToolsInCommit(c)
    if (tools.length) aiCommits++
    for (const t of tools) aiByTool[t] = (aiByTool[t] ?? 0) + 1
  }

  // Streaks and breaks, over active days in calendar order.
  const activeIdx = Object.keys(daily).map(dayIndex).sort((a, b) => a - b)
  let longest = { days: 0, start: '', end: '' }
  let gap = { days: 0, start: '', end: '' }
  for (let i = 0, runStart = 0; i < activeIdx.length; i++) {
    if (i > 0 && activeIdx[i] !== activeIdx[i - 1] + 1) {
      const g = activeIdx[i] - activeIdx[i - 1] - 1
      if (g > gap.days) gap = { days: g, start: dayFromIndex(year, activeIdx[i - 1] + 1), end: dayFromIndex(year, activeIdx[i] - 1) }
      runStart = i
    }
    const len = i - runStart + 1
    if (len > longest.days) longest = { days: len, start: dayFromIndex(year, activeIdx[runStart]), end: dayFromIndex(year, activeIdx[i]) }
  }

  let busiestDay = { day: '', commits: 0 }
  for (const [day, n] of Object.entries(daily)) if (n > busiestDay.commits) busiestDay = { day, commits: n }

  const n = commits.length || 1
  const share = (/** @type {number} */ a, /** @type {number} */ b) => byHour.slice(a, b).reduce((s, x) => s + x, 0) / n
  const dayparts = {
    night: share(0, 5) + share(22, 24),
    morning: share(5, 12),
    afternoon: share(12, 18),
    evening: share(18, 22),
  }
  const chronotype = /** @type {keyof typeof dayparts} */ (
    Object.entries(dayparts).sort((a, b) => b[1] - a[1])[0][0]
  )

  const langTotal = [...langLines.values()].reduce((s, x) => s + x, 0) || 1
  const languages = [...langLines.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, lines]) => ({ name, color: colorOf(name), lines, share: lines / langTotal }))

  const pick = (/** @type {Commit | null | undefined} */ c) =>
    c ? { subject: c.subject, repo: c.repo, date: c.date, day: c.day, hour: c.hour, minute: minuteOf(c) } : null

  const stats = {
    year,
    who: meta.who,
    mode: meta.mode,
    totals: {
      commits: commits.length,
      additions,
      deletions,
      files: touchedFiles.size,
      repos: repos.size,
      reposScanned: meta.repoCount,
      activeDays: activeIdx.length,
      daysInYear: totalDays,
      // So far, for the year still in progress.
      daysElapsed: elapsedDays(year),
      languages: languages.filter((l) => l.share >= 0.01).length,
    },
    daily,
    byHour,
    byWeekday,
    byMonth,
    punchcard,
    streak: longest,
    longestBreak: gap,
    busiestDay,
    busiestMonth: byMonth.indexOf(Math.max(...byMonth)),
    busiestWeekday: byWeekday.indexOf(Math.max(...byWeekday)),
    peakHour: byHour.indexOf(Math.max(...byHour)),
    chronotype,
    dayparts,
    weekendShare: weekend / n,
    languages: languages.slice(0, 10),
    repos: [...repos.entries()]
      .sort((a, b) => b[1].commits - a[1].commits)
      .slice(0, 8)
      .map(([name, r]) => ({ name, commits: r.commits, additions: r.add, deletions: r.del })),
    topFiles: [...files.values()].sort((a, b) => b.commits - a.commits).slice(0, 5),
    firstCommit: pick(commits[0]),
    lastCommit: pick(commits[commits.length - 1]),
    biggestCommit: biggest ? { ...pick(biggest.c), lines: biggest.lines } : null,
    latestNight: latest ? pick(latest.c) : null,
    messages: {
      avgLength: commits.length ? Math.round(msgChars / commits.length) : 0,
      shortest: pick(shortest),
      types,
      topWords: [...words.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12),
      emoji,
    },
    ai: {
      coAuthored: aiCommits,
      coAuthoredShare: aiCommits / n,
      byTool: aiByTool,
      ...Object.fromEntries(AI_LOGS.map(([key]) => [key, meta.ai?.[key] ?? null])),
    },
    /** @type {{ primary: string, badges: string[] }} */
    persona: { primary: 'builder', badges: [] },
  }
  stats.persona = pickPersona(stats)
  return stats
}

/** @typedef {ReturnType<typeof computeStats>} Stats */
