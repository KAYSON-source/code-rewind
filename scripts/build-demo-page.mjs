// Build docs/index.html: the live demo served by GitHub Pages.
//   node scripts/build-demo-page.mjs
import { writeFileSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { computeStats } from '../src/stats.js'
import { demoAi, demoCommits } from '../src/demo.js'
import { buildReport } from '../src/report/build.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
const year = Number(process.argv[2]) || new Date().getFullYear()
const stats = computeStats(demoCommits(year), { year, who: 'Ada', mode: 'me', repoCount: 5, ai: demoAi() })
writeFileSync(join(root, 'docs', 'index.html'), buildReport(stats, { lang: 'en', version, demo: true, autoLang: true }))
console.log('wrote docs/index.html for', year)
