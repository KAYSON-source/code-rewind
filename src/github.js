// --github <user>: someone's year from GitHub instead of from local clones.
// The commit search API says which commits and repositories; a shallow clone
// of the busiest repositories (just this year's history) then gives the same
// line counts, languages and files a local run would. Repositories that are
// too big or fail to clone still count, from the search results alone.

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { git, readCommits } from './git.js'

const API = 'https://api.github.com'
/** Repositories bigger than this (GitHub reports KB) are not cloned. */
const MAX_CLONE_KB = 250_000
/** Search results stop at 1,000 per query. */
const MAX_PAGES = 10

export class GitHubError extends Error {
  /** @param {string} message @param {'not-found' | 'rate-limit' | 'network' | 'http'} kind */
  constructor(message, kind) {
    super(message)
    this.kind = kind
  }
}

/** A token from the environment, if there is one. Never required. */
export function githubToken() {
  return process.env.GITHUB_TOKEN || process.env.GH_TOKEN || ''
}

/**
 * Run a command and return its trimmed stdout, or '' if it fails or is missing.
 * @param {string} cmd @param {string[]} args @param {number} [timeoutMs]
 * @returns {Promise<string>}
 */
function output(cmd, args, timeoutMs = 8000) {
  return new Promise((res) => {
    let child
    try {
      child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'ignore'], timeout: timeoutMs, windowsHide: true })
    } catch {
      res('')
      return
    }
    /** @type {Buffer[]} */ const out = []
    child.stdout.on('data', (d) => out.push(d))
    child.on('error', () => res(''))
    child.on('close', (code) => res(code === 0 ? Buffer.concat(out).toString('utf8').trim() : ''))
  })
}

/** A token for higher rate limits: the environment's, else the GitHub CLI's if it is signed in. */
export async function findGitHubToken() {
  return githubToken() || (await output('gh', ['auth', 'token']))
}

/**
 * Who "you" are on GitHub, without asking: `git config github.user`,
 * then the account the GitHub CLI is signed in to, then the owner of a token.
 * @param {string} [token]
 * @returns {Promise<string>} the login, or '' if none of these knows
 */
export async function detectGitHubUser(token = '') {
  const configured = await output('git', ['config', '--get', 'github.user'])
  if (configured) return configured
  const fromCli = await output('gh', ['api', 'user', '--jq', '.login'])
  if (fromCli) return fromCli
  if (token) {
    try {
      return (await api('/user', token)).login ?? ''
    } catch {}
  }
  return ''
}

/**
 * @param {string} path
 * @param {string} token
 * @returns {Promise<any>}
 */
async function api(path, token) {
  /** @type {Record<string, string>} */
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'code-rewind', 'X-GitHub-Api-Version': '2022-11-28' }
  if (token) headers.Authorization = `Bearer ${token}`
  let res
  try {
    res = await fetch(API + path, { headers, signal: AbortSignal.timeout(30_000) })
  } catch (err) {
    throw new GitHubError(`could not reach GitHub: ${/** @type {Error} */ (err).message}`, 'network')
  }
  if (res.status === 404 || res.status === 422) throw new GitHubError(`${path}: not found`, 'not-found')
  if (res.status === 403 || res.status === 429) {
    if (res.headers.get('x-ratelimit-remaining') === '0' || res.status === 429) throw new GitHubError('GitHub rate limit reached', 'rate-limit')
  }
  if (!res.ok) throw new GitHubError(`GitHub answered ${res.status} for ${path}`, 'http')
  return res.json()
}

/**
 * A search result as a Commit. Without a clone there are no file stats.
 * @param {any} item
 * @param {string} repo
 * @returns {import('./git.js').Commit | null}
 */
export function commitFromSearch(item, repo) {
  const a = item?.commit?.author
  const date = String(a?.date ?? '')
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})/.exec(date)
  if (!m) return null
  const [, y, mo, d, h] = m
  const message = String(item.commit.message ?? '')
  const nl = message.indexOf('\n')
  const subject = (nl < 0 ? message : message.slice(0, nl)).trim()
  const body = nl < 0 ? '' : message.slice(nl + 1).trim()
  const coAuthors = []
  const re = /^\s*co-authored-by:\s*(.+?)\s*$/gim
  let c
  while ((c = re.exec(body))) coAuthors.push(c[1])
  return {
    hash: item.sha,
    repo,
    authorName: a.name ?? '',
    authorEmail: String(a.email ?? '').toLowerCase(),
    date,
    ts: Date.parse(date),
    day: `${y}-${mo}-${d}`,
    hour: Number(h),
    weekday: new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d))).getUTCDay(),
    subject,
    body,
    coAuthors,
    files: [],
  }
}

/**
 * Short display names: "repo", or "owner/repo" when two share a name.
 * @param {string[]} fullNames
 */
export function displayNames(fullNames) {
  /** @type {Map<string, number>} */ const seen = new Map()
  for (const f of fullNames) seen.set(f.split('/')[1], (seen.get(f.split('/')[1]) ?? 0) + 1)
  return new Map(fullNames.map((f) => [f, (seen.get(f.split('/')[1]) ?? 0) > 1 ? f : f.split('/')[1]]))
}

/**
 * @typedef {object} GitHubProgress
 * @property {'search' | 'clone'} step
 * @property {number} done
 * @property {number} total
 */

/**
 * @param {string} login
 * @param {number} year
 * @param {{ token?: string, maxRepos?: number, clone?: boolean, cacheDir?: string, onProgress?: (p: GitHubProgress) => void }} [opts]
 */
export async function collectFromGitHub(login, year, opts = {}) {
  const token = opts.token ?? githubToken()
  const user = await api(`/users/${encodeURIComponent(login)}`, token)

  // 1. Every commit GitHub attributes to this account in the year (default branches only).
  /** @type {any[]} */ const items = []
  let total = 0
  let limited = false
  for (let page = 1; page <= MAX_PAGES; page++) {
    // Public commits only, even when the token could see private ones: the report is made to be shared.
    const q = encodeURIComponent(`author:${user.login} author-date:${year}-01-01..${year}-12-31 is:public`)
    let r
    try {
      r = await api(`/search/commits?q=${q}&sort=author-date&order=asc&per_page=100&page=${page}`, token)
    } catch (err) {
      if (err instanceof GitHubError && err.kind === 'rate-limit' && items.length) {
        limited = true
        break
      }
      throw err
    }
    total = r.total_count ?? 0
    items.push(...(r.items ?? []))
    opts.onProgress?.({ step: 'search', done: items.length, total: Math.min(total, MAX_PAGES * 100) })
    if (!r.items?.length || items.length >= Math.min(total, MAX_PAGES * 100)) break
  }

  /** @type {Map<string, any[]>} */ const byRepo = new Map()
  for (const it of items) {
    const full = it?.repository?.full_name
    if (!full) continue
    if (!byRepo.has(full)) byRepo.set(full, [])
    byRepo.get(full)?.push(it)
  }
  const names = displayNames([...byRepo.keys()])
  // The addresses this account commits under, so a clone counts the same person.
  const emails = [...new Set(items.map((it) => String(it?.commit?.author?.email ?? '').toLowerCase()).filter(Boolean))]
  emails.push(`${user.login.toLowerCase()}@users.noreply.github.com`, `${user.id}+${user.login.toLowerCase()}@users.noreply.github.com`)

  /** @type {Map<string, import('./git.js').Commit>} */ const commits = new Map()
  for (const [full, list] of byRepo) {
    for (const it of list) {
      const c = commitFromSearch(it, names.get(full) ?? full)
      if (c && c.day.startsWith(`${year}-`)) commits.set(c.hash, c)
    }
  }

  // 2. Shallow clones of the busiest repositories, for lines, files and languages.
  let cloned = 0
  if (opts.clone !== false) {
    const ranked = [...byRepo.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, opts.maxRepos ?? 20)
    const cacheDir = opts.cacheDir ?? join(tmpdir(), 'code-rewind', 'github')
    mkdirSync(cacheDir, { recursive: true })
    let next = 0
    let done = 0
    const worker = async () => {
      while (next < ranked.length) {
        const [full, list] = ranked[next++]
        const size = list[0]?.repository?.size
        const dir = await shallowClone(full, year, cacheDir, token, user.login, typeof size === 'number' ? size : undefined)
        if (dir) {
          const name = names.get(full) ?? full
          const local = await readCommits(dir, name, year, { mode: 'identity', emails, names: [] })
          if (local.length) {
            cloned++
            for (const c of local) commits.set(c.hash, c)
          }
        }
        opts.onProgress?.({ step: 'clone', done: ++done, total: ranked.length })
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, ranked.length) }, worker))
  }

  return {
    login: user.login,
    name: user.name || user.login,
    commits: [...commits.values()].sort((a, b) => a.ts - b.ts),
    repoCount: byRepo.size,
    cloned,
    found: total,
    truncated: limited || total > items.length,
  }
}

/**
 * Clone only this year's history of a public repository into the cache.
 * Reuses a clone made in the last six hours. Returns the clone's path, or null.
 * @param {string} full owner/name
 * @param {number} year
 * @param {string} cacheDir
 * @param {string} token
 * @param {string} login
 * @param {number} [sizeKb]
 */
async function shallowClone(full, year, cacheDir, token, login, sizeKb) {
  const dir = join(cacheDir, `${full.replace('/', '__')}.git`)
  try {
    if (existsSync(dir) && Date.now() - statSync(dir).mtimeMs < 6 * 3600_000) return dir
  } catch {}
  if (sizeKb === undefined) {
    try {
      sizeKb = (await api(`/repos/${full}`, token)).size
    } catch {
      return null
    }
  }
  if ((sizeKb ?? 0) > MAX_CLONE_KB) return null
  rmSync(dir, { recursive: true, force: true })
  // A month of slack before the year, so the shallow boundary (whose diff
  // would look like the whole tree) is never a commit we count.
  const args = ['clone', '--bare', '--quiet', '--no-tags', `--shallow-since=${year - 1}-12-01`]
  // Every branch of your own repositories; only the default branch of others'.
  if (full.split('/')[0].toLowerCase() !== login.toLowerCase()) args.push('--single-branch')
  args.push(`https://github.com/${full}.git`, dir)
  const r = await git(args, undefined, { timeoutMs: 180_000, env: { GIT_TERMINAL_PROMPT: '0' } })
  if (r.code !== 0) {
    rmSync(dir, { recursive: true, force: true })
    return null
  }
  return dir
}
