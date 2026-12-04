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
const site = 'https://kayson-source.github.io/code-rewind/'
const desc = 'One command turns your git history into a year in review and a poster to share. Runs on your machine. 一条命令生成你的程序员年度报告。'
// Link previews (WeChat, X, Slack, ...) show the poster card instead of a bare URL.
const meta = [
  ['name="description"', desc],
  ['property="og:type"', 'website'],
  ['property="og:url"', site],
  ['property="og:title"', 'code-rewind: your year in code, rewound'],
  ['property="og:description"', desc],
  ['property="og:image"', site + 'social.png'],
  ['property="og:image:width"', '1280'],
  ['property="og:image:height"', '640'],
  ['name="twitter:card"', 'summary_large_image'],
  ['name="twitter:image"', site + 'social.png'],
].map(([k, v]) => `<meta ${k} content="${v}">`).join('\n')
const html = buildReport(stats, { lang: 'en', version, demo: true, autoLang: true }).replace('<title>', meta + '\n<title>')
writeFileSync(join(root, 'docs', 'index.html'), html)
console.log('wrote docs/index.html for', year)
