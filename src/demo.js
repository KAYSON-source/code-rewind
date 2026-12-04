// A made-up developer's year, so anyone can see the report without a repository
// (and so screenshots never show real people's data). Deterministic: same seed, same year.

/** @typedef {import('./git.js').Commit} Commit */

/** Small seeded PRNG (mulberry32). @param {number} seed */
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const REPOS = [
  // Files are listed most-edited first; later ones are picked less often.
  { name: 'atlas-api', weight: 5, files: ['internal/billing/invoice.go', 'internal/api/routes.go', 'internal/auth/session.go', 'internal/db/queries.go', 'cmd/server/main.go', 'internal/billing/invoice_test.go', 'README.md', 'go.mod'] },
  { name: 'atlas-web', weight: 4, files: ['src/pages/Dashboard.tsx', 'src/components/InvoiceTable.tsx', 'src/hooks/useSession.ts', 'src/App.tsx', 'src/styles/theme.css', 'package.json'] },
  { name: 'tiny-raytracer', weight: 1.4, files: ['src/bvh.rs', 'src/material.rs', 'src/main.rs', 'Cargo.toml'] },
  { name: 'ml-notebooks', weight: 1, files: ['train.py', 'data/loader.py', 'eval.py'] },
  { name: 'dotfiles', weight: 0.6, files: ['nvim/init.lua', 'zshrc', 'install.sh'] },
]

const SUBJECTS = [ // [type, weight, templates]
  ['feat', 30, ['add {thing} endpoint', 'support {thing} in the dashboard', 'implement {thing} caching', 'add dark mode toggle', 'introduce {thing} retries']],
  ['fix', 26, ['handle empty {thing}', 'race in {thing} refresh', 'off-by-one in pagination', 'null check for {thing}', 'flaky {thing} test', 'typo']],
  ['refactor', 12, ['split {thing} into modules', 'simplify {thing} state', 'rename {thing} helpers']],
  ['docs', 7, ['document {thing} setup', 'update README']],
  ['test', 9, ['cover {thing} edge cases', 'add {thing} integration test']],
  ['chore', 11, ['bump deps', 'release v{v}', 'update CI matrix']],
  ['perf', 5, ['speed up {thing} query', 'cache {thing} lookups']],
]
const THINGS = ['session', 'invoice', 'webhook', 'search', 'avatar', 'billing', 'export', 'rate limit', 'BVH', 'shader', 'tokenizer', 'migration']

/**
 * @param {number} year
 * @param {number} [seed]
 * @returns {Commit[]}
 */
export function demoCommits(year, seed = 2026) {
  const rand = rng(seed)
  const pick = /** @template T @param {T[]} xs @returns {T} */ (xs) => xs[Math.floor(rand() * xs.length)]
  const totalWeight = REPOS.reduce((s, r) => s + r.weight, 0)
  const pickRepo = () => {
    let x = rand() * totalWeight
    for (const r of REPOS) if ((x -= r.weight) <= 0) return r
    return REPOS[0]
  }
  /** @type {Commit[]} */ const commits = []
  const days = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000
  const typeTotal = SUBJECTS.reduce((s, x) => s + /** @type {number} */ (x[1]), 0)
  const pickType = () => {
    let x = rand() * typeTotal
    for (const s of SUBJECTS) if ((x -= /** @type {number} */ (s[1])) <= 0) return s
    return SUBJECTS[0]
  }
  const pickFile = (/** @type {string[]} */ files) => files[Math.floor(rand() * rand() * files.length)]
  // Stop at today when showing the current year: no commits from the future.
  const now = new Date()
  const lastDay = year === now.getFullYear() ? Math.floor((Date.UTC(year, now.getMonth(), now.getDate()) - Date.UTC(year, 0, 1)) / 86400000) : days - 1
  let n = 0
  for (let d = 0; d <= lastDay; d++) {
    const date = new Date(Date.UTC(year, 0, 1) + d * 86400000)
    const month = date.getUTCMonth()
    const weekday = date.getUTCDay()
    // A three-week holiday in August, a 40-day streak in spring, quieter weekends,
    // more work as the year goes on, and a launch week in October.
    if (month === 7 && date.getUTCDate() >= 4 && date.getUTCDate() <= 25) continue
    const inStreak = d >= 70 && d < 110
    const launch = month === 9 && date.getUTCDate() >= 12 && date.getUTCDate() <= 17
    const weekend = weekday === 0 || weekday === 6
    const activeChance = inStreak || launch ? 1 : weekend ? 0.35 : 0.82
    if (rand() > activeChance) continue
    const ramp = 1 + d / days
    const busy = launch ? 10 + Math.floor(rand() * 12) : rand() < 0.05 ? 9 : 0
    const count = 1 + Math.floor(rand() * (weekend ? 3 : 6) * ramp) + busy
    for (let i = 0; i < count; i++) {
      // Evenings and late nights, with a smaller afternoon hump.
      const r = rand()
      const hour = r < 0.18 ? 9 + Math.floor(rand() * 3) : r < 0.45 ? 13 + Math.floor(rand() * 5) : r < 0.85 ? 20 + Math.floor(rand() * 4) : Math.floor(rand() * 3)
      const minute = Math.floor(rand() * 60)
      const repo = pickRepo()
      const [type, , templates] = pickType()
      const subject = `${type}: ${pick(/** @type {string[]} */ (templates)).replace('{thing}', pick(THINGS)).replace('{v}', `1.${Math.floor(d / 30)}.0`)}`
      const files = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => {
        const big = rand() < 0.04
        return { path: pickFile(repo.files), add: Math.floor(rand() * (big ? 600 : 60)), del: Math.floor(rand() * (type === 'refactor' ? 80 : 25)), binary: false }
      })
      const ai = month >= 4 && rand() < (month >= 8 ? 0.42 : 0.2)
      const iso = `${date.toISOString().slice(0, 10)}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+08:00`
      commits.push({
        hash: `demo${(n++).toString(16).padStart(8, '0')}`,
        repo: repo.name,
        authorName: 'Ada',
        authorEmail: 'ada@example.com',
        date: iso,
        ts: Date.parse(iso),
        day: date.toISOString().slice(0, 10),
        hour,
        weekday,
        subject: rand() < 0.03 ? pick(FUNNY) : subject,
        body: ai ? 'Co-authored-by: Claude <noreply@anthropic.com>' : '',
        coAuthors: ai ? ['Claude <noreply@anthropic.com>'] : [],
        files,
      })
    }
  }
  // Launch night: the commit every developer has made at least once.
  const launchNight = `${year}-10-17T03:47:00+08:00`
  if (Date.parse(launchNight) <= Date.now() || year < now.getFullYear()) {
    commits.push({
      hash: 'demo-launch', repo: 'atlas-web', authorName: 'Ada', authorEmail: 'ada@example.com',
      date: launchNight, ts: Date.parse(launchNight), day: `${year}-10-17`, hour: 3, weekday: new Date(Date.UTC(year, 9, 17)).getUTCDay(),
      subject: 'ship it 🚀', body: 'Co-authored-by: Claude <noreply@anthropic.com>', coAuthors: ['Claude <noreply@anthropic.com>'],
      files: [{ path: 'src/pages/Dashboard.tsx', add: 12, del: 3, binary: false }],
    })
  }
  return commits.sort((a, b) => a.ts - b.ts)
}

const FUNNY = ['wip', 'fix', '✨', 'ok now it works', 'please work', 'final final v2', 'it was DNS', 'undo the undo']

/** Made-up AI usage to go with the demo commits. */
export function demoAi() {
  return {
    claude: {
      sessions: 412, projects: 9, prompts: 3870, replies: 25110, activeDays: 168,
      busiestDay: null, tokens: { input: 0, output: 9_120_000, cacheRead: 0, cacheWrite: 0, total: 1_284_000_000 }, topModel: 'claude-opus-5-5',
    },
    gemini: {
      sessions: 41, prompts: 310, activeDays: 27, busiestDay: null,
      tokens: { input: 0, output: 380_000, cached: 0, total: 46_000_000 }, topModel: 'gemini-3-pro',
    },
    codex: {
      sessions: 96, prompts: 640, activeDays: 51, busiestDay: null,
      tokens: { input: 0, output: 1_400_000, cached: 0, total: 212_000_000 }, topModel: null,
    },
  }
}
