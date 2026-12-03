// Build a throwaway git repository with commits at chosen times and authors.

import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

/**
 * @typedef {object} FixtureCommit
 * @property {string} date          ISO date with offset, e.g. 2026-03-12T23:47:00+08:00
 * @property {string} message
 * @property {Record<string, string>} files  path -> full new contents
 * @property {string} [name]
 * @property {string} [email]
 */

/**
 * @param {FixtureCommit[]} commits
 * @param {{ name?: string, email?: string, dir?: string }} [opts]
 */
export function makeRepo(commits, opts = {}) {
  const dir = opts.dir ?? mkdtempSync(join(tmpdir(), 'code-rewind-test-'))
  mkdirSync(dir, { recursive: true })
  const run = (/** @type {string[]} */ args, /** @type {Record<string,string>} */ env = {}) =>
    execFileSync('git', args, { cwd: dir, env: { ...process.env, ...env }, stdio: 'pipe' })
  run(['init', '-q', '-b', 'main'])
  run(['config', 'user.name', opts.name ?? 'Test Person'])
  run(['config', 'user.email', opts.email ?? 'test@example.com'])
  run(['config', 'commit.gpgsign', 'false'])
  for (const c of commits) {
    for (const [path, content] of Object.entries(c.files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), content)
    }
    run(['add', '-A'])
    run(['commit', '-q', '--allow-empty', '-m', c.message], {
      GIT_AUTHOR_DATE: c.date,
      GIT_COMMITTER_DATE: c.date,
      GIT_AUTHOR_NAME: c.name ?? opts.name ?? 'Test Person',
      GIT_AUTHOR_EMAIL: c.email ?? opts.email ?? 'test@example.com',
    })
  }
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) }
}

/** @param {number} n */
export function lines(n, prefix = 'line') {
  return Array.from({ length: n }, (_, i) => `${prefix} ${i}`).join('\n') + '\n'
}
