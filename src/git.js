// Everything that talks to git: finding repositories, working out who "you" are,
// and turning `git log --numstat` into plain commit objects.

import { spawn } from 'node:child_process'
import { readdirSync, statSync, existsSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

/**
 * @typedef {object} FileChange
 * @property {string} path
 * @property {number} add
 * @property {number} del
 * @property {boolean} binary
 *
 * @typedef {object} Commit
 * @property {string} hash
 * @property {string} repo        display name of the repository
 * @property {string} authorName
 * @property {string} authorEmail
 * @property {string} date        author date, ISO 8601 with the author's own UTC offset
 * @property {number} ts          epoch milliseconds
 * @property {string} day         YYYY-MM-DD in the author's local time
 * @property {number} hour        0-23 in the author's local time
 * @property {number} weekday     0 (Sunday) - 6 (Saturday), author's local time
 * @property {string} subject
 * @property {string} body
 * @property {string[]} coAuthors  "Name <email>" from Co-authored-by trailers
 * @property {FileChange[]} files
 */

const SKIP_DIRS = new Set([
  'node_modules', '.git', 'Library', '.Trash', '.cache', '.npm', '.cargo', '.rustup', '.pyenv',
  '.venv', 'venv', '__pycache__', 'vendor', 'Pods', 'DerivedData', '.gradle', '.m2', 'go',
  'Applications', 'Movies', 'Music', 'Pictures', 'dist', 'build', 'target', '.next',
])

/**
 * Run git and collect stdout. Resolves with { code, stdout, stderr }.
 * @param {string[]} args
 * @param {string} [cwd]
 * @param {{ timeoutMs?: number, env?: Record<string, string> }} [opts]
 * @returns {Promise<{code: number, stdout: string, stderr: string}>}
 */
export function git(args, cwd, opts = {}) {
  return new Promise((res) => {
    let child
    try {
      child = spawn('git', args, {
        cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        timeout: opts.timeoutMs,
        env: opts.env ? { ...process.env, ...opts.env } : undefined,
      })
    } catch (err) {
      res({ code: 127, stdout: '', stderr: String(err) })
      return
    }
    /** @type {Buffer[]} */ const out = []
    /** @type {Buffer[]} */ const errOut = []
    child.stdout.on('data', (d) => out.push(d))
    child.stderr.on('data', (d) => errOut.push(d))
    child.on('error', (err) => res({ code: 127, stdout: '', stderr: String(err) }))
    child.on('close', (code) =>
      res({ code: code ?? 1, stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(errOut).toString('utf8') }),
    )
  })
}

export async function gitAvailable() {
  const r = await git(['--version'])
  return r.code === 0
}

/**
 * Turn the paths given on the command line into a list of repository roots.
 * A path inside a work tree means that repository; any other directory is
 * searched for repositories up to `depth` levels down.
 * @param {string[]} paths
 * @param {number} depth
 * @returns {Promise<string[]>}
 */
export async function findRepos(paths, depth) {
  /** @type {Set<string>} */ const roots = new Set()
  for (const p of paths) {
    const abs = resolve(p)
    if (!existsSync(abs)) continue
    const top = await git(['rev-parse', '--show-toplevel'], abs)
    if (top.code === 0 && top.stdout.trim()) {
      roots.add(resolve(top.stdout.trim()))
      continue
    }
    walk(abs, depth, roots)
  }
  return [...roots].sort()
}

/**
 * @param {string} dir
 * @param {number} depth
 * @param {Set<string>} roots
 */
function walk(dir, depth, roots) {
  /** @type {import('node:fs').Dirent[]} */
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  if (entries.some((e) => e.name === '.git')) {
    roots.add(dir)
    return // don't descend into a repository looking for more
  }
  if (depth <= 0) return
  for (const e of entries) {
    if (!e.isDirectory() || e.isSymbolicLink()) continue
    if (SKIP_DIRS.has(e.name) || (e.name.startsWith('.') && e.name !== '.config')) continue
    walk(join(dir, e.name), depth - 1, roots)
  }
}

/**
 * The identities git is configured with in these repositories (local + global config).
 * @param {string[]} repos
 * @returns {Promise<{emails: string[], names: string[]}>}
 */
export async function configuredIdentity(repos) {
  /** @type {Set<string>} */ const emails = new Set()
  /** @type {Set<string>} */ const names = new Set()
  const dirs = repos.length ? repos : [process.cwd()]
  for (const dir of dirs) {
    const [e, n] = await Promise.all([git(['config', 'user.email'], dir), git(['config', 'user.name'], dir)])
    if (e.code === 0 && e.stdout.trim()) emails.add(e.stdout.trim().toLowerCase())
    if (n.code === 0 && n.stdout.trim()) names.add(n.stdout.trim())
  }
  return { emails: [...emails], names: [...names] }
}

/**
 * Who should count as "you".
 * @typedef {{ mode: 'everyone' } | { mode: 'identity', emails: string[], names: string[] } | { mode: 'patterns', patterns: string[] }} AuthorFilter
 */

/**
 * @param {AuthorFilter} filter
 * @param {string} name
 * @param {string} email
 */
export function matchesAuthor(filter, name, email) {
  if (filter.mode === 'everyone') return true
  const n = name.toLowerCase()
  const e = email.toLowerCase()
  if (filter.mode === 'identity') {
    return filter.emails.includes(e) || filter.names.some((x) => x.toLowerCase() === n)
  }
  return filter.patterns.some((p) => {
    const q = p.toLowerCase()
    return n.includes(q) || e.includes(q)
  })
}

const RS = '\x1e'
const US = '\x1f'
const FORMAT = `--pretty=format:${RS}%H${US}%an${US}%ae${US}%aI${US}%s${US}%b${US}`

/**
 * Read one repository's commits for a year.
 * @param {string} repoPath
 * @param {string} repoName
 * @param {number} year
 * @param {AuthorFilter} filter
 * @returns {Promise<Commit[]>}
 */
export async function readCommits(repoPath, repoName, year, filter) {
  const args = [
    '-c', 'core.quotepath=off',
    'log', '--branches', '--remotes', '--tags', '--no-merges',
    // --since filters by committer date, which is never earlier than the author
    // date, so this keeps every commit authored in `year`. We filter exactly below.
    `--since=${year - 1}-12-30T00:00:00`,
    '--numstat', FORMAT,
  ]
  if (filter.mode === 'identity') {
    for (const e of filter.emails) args.push(`--author=<${e}>`)
    for (const n of filter.names) args.push(`--author=${n}`)
    args.push('--fixed-strings', '--regexp-ignore-case')
  } else if (filter.mode === 'patterns') {
    for (const p of filter.patterns) args.push(`--author=${p}`)
    args.push('--fixed-strings', '--regexp-ignore-case')
  }
  const r = await git(args, repoPath)
  if (r.code !== 0) return [] // empty repository, corrupt refs, etc.
  return parseLog(r.stdout, repoName).filter(
    (c) => c.day.startsWith(`${year}-`) && matchesAuthor(filter, c.authorName, c.authorEmail),
  )
}

/**
 * Parse the output of `git log --numstat` produced with FORMAT.
 * @param {string} raw
 * @param {string} repo
 * @returns {Commit[]}
 */
export function parseLog(raw, repo) {
  /** @type {Commit[]} */ const commits = []
  for (const record of raw.split(RS)) {
    if (!record.trim()) continue
    const parts = record.split(US)
    if (parts.length < 7) continue
    const [hash, authorName, authorEmail, date, subject, body] = parts
    const numstat = parts.slice(6).join(US)
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})/.exec(date)
    if (!m) continue
    const [, y, mo, d, h] = m
    const files = parseNumstat(numstat)
    commits.push({
      hash,
      repo,
      authorName,
      authorEmail: authorEmail.toLowerCase(),
      date,
      ts: Date.parse(date),
      day: `${y}-${mo}-${d}`,
      hour: Number(h),
      weekday: new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d))).getUTCDay(),
      subject: subject.trim(),
      body: body.trim(),
      coAuthors: parseCoAuthors(body),
      files,
    })
  }
  return commits
}

/** @param {string} text */
export function parseNumstat(text) {
  /** @type {FileChange[]} */ const files = []
  for (const line of text.split('\n')) {
    const m = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line.trim() ? line.replace(/\r$/, '') : '')
    if (!m) continue
    const binary = m[1] === '-'
    files.push({ path: renamedPath(m[3]), add: binary ? 0 : Number(m[1]), del: binary ? 0 : Number(m[2]), binary })
  }
  return files
}

/**
 * numstat shows renames as `dir/{old => new}/f` or `old => new`; keep the new path.
 * @param {string} p
 */
export function renamedPath(p) {
  if (!p.includes(' => ')) return p
  const brace = /\{([^{}]*) => ([^{}]*)\}/
  if (brace.test(p)) return p.replace(brace, '$2').replace(/\/\//g, '/').replace(/^\//, '')
  return p.split(' => ')[1]
}

/** @param {string} body */
export function parseCoAuthors(body) {
  /** @type {string[]} */ const out = []
  const re = /^\s*co-authored-by:\s*(.+?)\s*$/gim
  let m
  while ((m = re.exec(body))) out.push(m[1])
  return out
}

/**
 * Give every repository a short, unique display name.
 * @param {string[]} roots
 * @returns {Map<string, string>}
 */
export function repoNames(roots) {
  /** @type {Map<string, string>} */ const names = new Map()
  /** @type {Map<string, number>} */ const seen = new Map()
  for (const r of roots) seen.set(basename(r), (seen.get(basename(r)) ?? 0) + 1)
  for (const r of roots) {
    const b = basename(r)
    names.set(r, (seen.get(b) ?? 0) > 1 ? `${basename(resolve(r, '..'))}/${b}` : b)
  }
  return names
}

/**
 * Read commits from many repositories with a small amount of parallelism,
 * dropping duplicates (the same commit in a fork and its upstream, say).
 * @param {string[]} roots
 * @param {number} year
 * @param {AuthorFilter} filter
 * @param {(done: number, total: number) => void} [onProgress]
 */
export async function collect(roots, year, filter, onProgress) {
  const names = repoNames(roots)
  /** @type {Map<string, Commit>} */ const byHash = new Map()
  let next = 0
  let done = 0
  async function worker() {
    while (next < roots.length) {
      const root = roots[next++]
      const commits = await readCommits(root, names.get(root) ?? basename(root), year, filter)
      for (const c of commits) if (!byHash.has(c.hash)) byHash.set(c.hash, c)
      onProgress?.(++done, roots.length)
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, roots.length) }, worker))
  return [...byHash.values()].sort((a, b) => a.ts - b.ts)
}

/**
 * Most frequent authors across repositories this year, to help someone whose
 * git identity isn't configured pick the right --author.
 * @param {string[]} roots
 * @param {number} year
 */
export async function topAuthors(roots, year) {
  /** @type {Map<string, number>} */ const counts = new Map()
  for (const root of roots.slice(0, 50)) {
    const r = await git(['log', '--branches', '--no-merges', `--since=${year}-01-01`, '--pretty=format:%an <%ae>'], root)
    if (r.code !== 0) continue
    for (const line of r.stdout.split('\n')) if (line) counts.set(line, (counts.get(line) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
}

/** @param {string} p */
export function isDirectory(p) {
  try {
    return statSync(p).isDirectory()
  } catch {
    return false
  }
}
