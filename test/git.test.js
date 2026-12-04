import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { collect, findRepos, parseCoAuthors, parseNumstat, renamedPath, repoNames, matchesAuthor } from '../src/git.js'
import { makeRepo, lines } from './helpers/fixture.js'

test('renamedPath keeps the new name', () => {
  assert.equal(renamedPath('src/{old => new}/a.js'), 'src/new/a.js')
  assert.equal(renamedPath('src/{ => lib}/a.js'), 'src/lib/a.js')
  assert.equal(renamedPath('src/{lib => }/a.js'), 'src/a.js')
  assert.equal(renamedPath('a.txt => b.txt'), 'b.txt')
  assert.equal(renamedPath('plain/path.js'), 'plain/path.js')
})

test('parseNumstat handles binary and text rows', () => {
  const rows = parseNumstat('\n3\t1\tsrc/a.js\n-\t-\tlogo.png\n10\t0\tREADME.md\n')
  assert.deepEqual(rows, [
    { path: 'src/a.js', add: 3, del: 1, binary: false },
    { path: 'logo.png', add: 0, del: 0, binary: true },
    { path: 'README.md', add: 10, del: 0, binary: false },
  ])
})

test('parseCoAuthors reads trailers case-insensitively', () => {
  const body = 'Something\n\nCo-authored-by: Claude <noreply@anthropic.com>\nco-authored-by: Sam <sam@x.io>'
  assert.deepEqual(parseCoAuthors(body), ['Claude <noreply@anthropic.com>', 'Sam <sam@x.io>'])
})

test('repoNames disambiguates same-named folders', () => {
  const names = repoNames(['/a/work/api', '/a/home/api', '/a/web'])
  assert.equal(names.get('/a/work/api'), 'work/api')
  assert.equal(names.get('/a/home/api'), 'home/api')
  assert.equal(names.get('/a/web'), 'web')
})

test('matchesAuthor modes', () => {
  assert.ok(matchesAuthor({ mode: 'everyone' }, 'x', 'y'))
  const id = /** @type {const} */ ({ mode: 'identity', emails: ['me@x.io'], names: ['Me Myself'] })
  assert.ok(matchesAuthor(id, 'Someone', 'ME@x.io'))
  assert.ok(matchesAuthor(id, 'me myself', 'other@x.io'))
  assert.ok(!matchesAuthor(id, 'Me', 'me@y.io'))
  assert.ok(matchesAuthor({ mode: 'patterns', patterns: ['octo'] }, 'The Octocat', 'a@b'))
})

test('collect reads one year of one author, with local times and line counts', async (t) => {
  const repo = makeRepo([
    { date: '2025-12-31T23:00:00+00:00', message: 'last year', files: { 'old.js': lines(5) } },
    { date: '2026-01-01T00:30:00+08:00', message: 'feat: start', files: { 'src/app.ts': lines(10) } },
    { date: '2026-03-12T23:47:00-05:00', message: 'fix: late night', files: { 'src/app.ts': lines(8), 'package-lock.json': lines(500) } },
    { date: '2026-03-13T09:00:00+00:00', message: 'not me', files: { 'x.py': lines(3) }, name: 'Other', email: 'other@example.com' },
    {
      date: '2026-06-01T10:00:00+02:00',
      message: 'refactor: rename\n\nCo-authored-by: Claude <noreply@anthropic.com>',
      files: { 'src/main.ts': lines(8) },
    },
  ])
  t.after(repo.cleanup)

  const roots = await findRepos([repo.dir], 2)
  assert.equal(roots.length, 1)
  const commits = await collect(roots, 2026, { mode: 'identity', emails: ['test@example.com'], names: [] })
  assert.deepEqual(commits.map((c) => c.subject), ['feat: start', 'fix: late night', 'refactor: rename'])
  // Author-local time, not the machine's time zone.
  assert.equal(commits[0].day, '2026-01-01')
  assert.equal(commits[0].hour, 0)
  assert.equal(commits[1].hour, 23)
  assert.equal(commits[1].weekday, 4) // 2026-03-12 is a Thursday
  assert.deepEqual(commits[2].coAuthors, ['Claude <noreply@anthropic.com>'])

  const everyone = await collect(roots, 2026, { mode: 'everyone' })
  assert.equal(everyone.length, 4)
})

test('findRepos walks folders but not into repositories', async (t) => {
  const parent = mkdtempSync(join(tmpdir(), 'code-rewind-walk-'))
  t.after(() => rmSync(parent, { recursive: true, force: true }))
  makeRepo([{ date: '2026-02-02T10:00:00Z', message: 'a', files: { 'a.txt': 'a' } }], { dir: join(parent, 'one') })
  makeRepo([{ date: '2026-02-02T10:00:00Z', message: 'b', files: { 'b.txt': 'b' } }], { dir: join(parent, 'group', 'two') })
  makeRepo([{ date: '2026-02-02T10:00:00Z', message: 'c', files: { 'c.txt': 'c' } }], { dir: join(parent, 'a', 'b', 'c', 'deep') })
  const shallow = await findRepos([parent], 2)
  assert.equal(shallow.length, 2)
  const deep = await findRepos([parent], 4)
  assert.equal(deep.length, 3)
})

test('commitFromSearch keeps the author’s own clock and co-authors', async () => {
  const { commitFromSearch, displayNames } = await import('../src/github.js')
  const c = commitFromSearch({
    sha: 'abc',
    commit: { author: { name: 'Ada', email: 'Ada@Example.com', date: '2026-11-27T23:38:43.000+09:00' }, message: 'feat: ship\n\nCo-authored-by: Claude <noreply@anthropic.com>' },
  }, 'atlas')
  assert.ok(c)
  assert.equal(c.day, '2026-11-27')
  assert.equal(c.hour, 23)
  assert.equal(c.weekday, 5)
  assert.equal(c.subject, 'feat: ship')
  assert.equal(c.authorEmail, 'ada@example.com')
  assert.deepEqual(c.coAuthors, ['Claude <noreply@anthropic.com>'])
  assert.deepEqual([...displayNames(['a/web', 'b/web', 'a/api']).values()], ['a/web', 'b/web', 'api'])
})
