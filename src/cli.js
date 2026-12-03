import { parseArgs } from 'node:util'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { collect, configuredIdentity, findRepos, gitAvailable, topAuthors } from './git.js'
import { computeStats } from './stats.js'
import { readAiUsage } from './ai.js'
import { renderSummary, colorSupport, makePaint } from './terminal.js'
import { buildReport } from './report/build.js'
import { demoAi, demoCommits } from './demo.js'
import { STRINGS, fill, resolveLang } from './i18n.js'

const here = dirname(fileURLToPath(import.meta.url))
export const VERSION = JSON.parse(readFileSync(join(here, '..', 'package.json'), 'utf8')).version

const HELP = `
code-rewind — your year in code, rewound.

Usage
  npx code-rewind [folders...] [options]

  With no folder, uses the repository you are in, or every repository
  below the current folder.

Options
  -y, --year <year>      Year to look back on (default: this year; last year in January)
  -a, --author <text>    Count commits whose author name or email contains <text>.
                         Repeat for several identities. Default: your git user.email
      --everyone         Count every author (a team or project report)
      --name <name>      Name shown on the report
  -d, --depth <n>        How deep to look for repositories in folders (default: 3)
  -o, --out <file>       Where to write the HTML report
      --no-open          Don't open the report in a browser
      --no-html          Only print the terminal summary
      --json             Print the raw numbers as JSON and exit
      --no-ai            Skip reading Claude Code and Codex session logs
      --lang <en|zh>     Language (default: from your system)
      --demo             Show a made-up developer's year
  -v, --version          Print the version
  -h, --help             Print this help

Everything runs locally. Nothing is uploaded.
`

/** @param {string[]} argv */
export async function main(argv = process.argv.slice(2)) {
  let parsed
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        year: { type: 'string', short: 'y' },
        author: { type: 'string', short: 'a', multiple: true },
        everyone: { type: 'boolean' },
        name: { type: 'string' },
        depth: { type: 'string', short: 'd' },
        out: { type: 'string', short: 'o' },
        'no-open': { type: 'boolean' },
        'no-html': { type: 'boolean' },
        json: { type: 'boolean' },
        'no-ai': { type: 'boolean' },
        lang: { type: 'string' },
        demo: { type: 'boolean' },
        version: { type: 'boolean', short: 'v' },
        help: { type: 'boolean', short: 'h' },
      },
    })
  } catch (err) {
    process.stderr.write(`${/** @type {Error} */ (err).message}\nRun code-rewind --help for usage.\n`)
    return 2
  }
  const { values: o, positionals } = parsed
  if (o.help) {
    process.stdout.write(HELP.trimStart())
    return 0
  }
  if (o.version) {
    process.stdout.write(`${VERSION}\n`)
    return 0
  }

  const lang = resolveLang(o.lang)
  const t = STRINGS[lang]
  const level = colorSupport(process.stderr)
  const p = makePaint(level)
  const err = (/** @type {string} */ s) => process.stderr.write(s + '\n')

  const now = new Date()
  const year = o.year ? Number(o.year) : now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()
  if (!Number.isInteger(year) || year < 1970 || year > 2100) {
    err(`--year must be a year like ${now.getFullYear()}`)
    return 2
  }
  const depth = o.depth ? Number(o.depth) : 3
  if (!Number.isInteger(depth) || depth < 0) {
    err('--depth must be a whole number')
    return 2
  }

  /** @type {import('./git.js').Commit[]} */ let commits
  let who
  /** @type {'me' | 'everyone'} */ let mode = o.everyone ? 'everyone' : 'me'
  let repoCount
  /** @type {any} */ let ai = { claude: null, codex: null }

  if (o.demo) {
    commits = demoCommits(year)
    who = o.name ?? 'Ada'
    mode = 'me'
    repoCount = 5
    ai = o['no-ai'] ? ai : demoAi()
  } else {
    if (!(await gitAvailable())) {
      err('git was not found. Install git and try again: https://git-scm.com/downloads')
      return 1
    }
    const paths = positionals.length ? positionals : ['.']
    const interactive = process.stderr.isTTY && !o.json
    if (interactive) process.stderr.write(p.dim(`  ${t.tScanning}`))
    const roots = await findRepos(paths, depth)
    repoCount = roots.length
    if (!roots.length) {
      if (interactive) process.stderr.write('\r\x1b[K')
      err(fill(t.tNoRepos, { paths: paths.join(', ') }))
      err(p.dim(t.tNoReposHint))
      return 1
    }

    /** @type {import('./git.js').AuthorFilter} */ let filter
    if (o.everyone) {
      filter = { mode: 'everyone' }
      who = o.name ?? t.team
    } else if (o.author?.length) {
      filter = { mode: 'patterns', patterns: o.author }
      who = o.name ?? o.author[0]
    } else {
      const id = await configuredIdentity(roots)
      if (!id.emails.length && !id.names.length) {
        if (interactive) process.stderr.write('\r\x1b[K')
        err(t.tNoIdentity)
        err(p.dim(t.tNoIdentityHint))
        for (const [author, n] of await topAuthors(roots, year)) err(`    ${author}  ${p.dim(String(n))}`)
        return 1
      }
      filter = { mode: 'identity', ...id }
      who = o.name ?? id.names[0] ?? id.emails[0].split('@')[0]
    }

    commits = await collect(roots, year, filter, (done, total) => {
      if (interactive) process.stderr.write(`\r\x1b[K${p.dim(`  ${t.tReading} ${done}/${total}`)}`)
    })
    if (interactive) process.stderr.write('\r\x1b[K')

    if (!commits.length) {
      err(fill(o.everyone ? t.tNoCommitsAll : t.tNoCommits, { who, year, repos: roots.length }))
      err(p.dim(t.tNoCommitsHint))
      return 1
    }
    // Show the name these commits were actually made under, not an email or a search term.
    if (!o.name && mode === 'me') who = mostCommonName(commits) ?? who
    // Session logs describe the person at this keyboard, not a whole team.
    if (!o['no-ai'] && mode === 'me') ai = await readAiUsage(year)
  }

  const stats = computeStats(commits, { year, who, mode, repoCount, ai })

  if (o.json) {
    process.stdout.write(JSON.stringify(stats, null, 2) + '\n')
    return 0
  }

  let reportPath
  let opened = false
  if (!o['no-html']) {
    reportPath = resolve(o.out ?? join(tmpdir(), 'code-rewind', `code-rewind-${year}${o.demo ? '-demo' : ''}.html`))
    mkdirSync(dirname(reportPath), { recursive: true })
    writeFileSync(reportPath, buildReport(stats, { lang, version: VERSION, demo: !!o.demo }))
    if (!o['no-open'] && !process.env.CI) opened = openInBrowser(reportPath)
  }

  process.stdout.write(renderSummary(stats, { lang, level: colorSupport(process.stdout), reportPath, opened }) + '\n')
  return 0
}

/** @param {import('./git.js').Commit[]} commits */
function mostCommonName(commits) {
  /** @type {Map<string, number>} */ const counts = new Map()
  for (const c of commits) if (c.authorName) counts.set(c.authorName, (counts.get(c.authorName) ?? 0) + 1)
  let best = null
  let n = 0
  for (const [k, v] of counts) if (v > n) [best, n] = [k, v]
  return best
}

/** @param {string} file */
function openInBrowser(file) {
  const [cmd, args] =
    process.platform === 'darwin' ? ['open', [file]] :
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', file]] :
    ['xdg-open', [file]]
  try {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true })
    child.on('error', () => {})
    child.unref()
    return true
  } catch {
    return false
  }
}
