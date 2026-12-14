import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
mkdirSync('dist', { recursive: true })
const files = ['ai.js', 'app.js', 'github.js', 'i18n.js', 'index.html', 'report.css', 'report.js', 'video.js', 'signal.js', 'depth.js']
const shared = ['stats.js', 'demo.js', 'languages.js', 'persona.js']
for (const file of [...files, ...shared]) {
  const source = shared.includes(file) ? '../src' : 'public'
  copyFileSync(source + '/' + file, 'dist/' + file)
  if (file.endsWith('.js')) execFileSync(process.execPath, ['--check', 'dist/' + file])
}
copyFileSync('../LICENSE', 'dist/LICENSE.txt')
const { STRINGS } = await import('./dist/i18n.js')
const { computeStats } = await import('./dist/stats.js')
const { demoCommits, demoAi } = await import('./dist/demo.js')
const stats = computeStats(demoCommits(2025), {year:2025, who:'Ada', mode:'me', repoCount:5, ai:demoAi()})
assert.ok(stats.totals.commits > 0)
for (const lang of ['en','ko','zh']) {
  assert.ok(STRINGS[lang].personas[stats.persona.primary])
  assert.deepEqual(Object.keys(STRINGS[lang]).sort(), Object.keys(STRINGS.en).sort())
}
const revision = process.env.GITHUB_SHA
if (revision && /^[0-9a-f]{40}$/.test(revision)) {
  const html = readFileSync('dist/index.html','utf8')
  writeFileSync('dist/index.html',html.replace('<head>', '<head>\n<meta name="revision" content="'+revision+'">'))
}
