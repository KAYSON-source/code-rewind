// Regenerate the README images from the demo data, using headless Chrome.
//   CHROME=/path/to/chrome node scripts/docs-images.mjs
// Dev-only: not part of the published package.

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { computeStats } from '../src/stats.js'
import { demoAi, demoCommits } from '../src/demo.js'
import { buildReport } from '../src/report/build.js'
import { renderSummary } from '../src/terminal.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'docs')
const work = mkdtempSync(join(tmpdir(), 'code-rewind-docs-'))
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
// A finished year reads better in screenshots than one that stops today.
const year = 2025
const stats = computeStats(demoCommits(year), { year, who: 'Ada', mode: 'me', repoCount: 5, ai: demoAi() })

/** @param {string[]} args */
const run = (args) => execFileSync(chrome, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=2', '--virtual-time-budget=4000', ...args], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 })

for (const lang of /** @type {const} */ (['en', 'zh', 'ko'])) {
  const html = join(work, `report-${lang}.html`)
  writeFileSync(html, buildReport(stats, { lang, version }))
  const url = pathToFileURL(html).href
  const shots = lang === 'en' ? { 'story-commits': '#slide-2', 'story-calendar': '#slide-4', 'story-clock': '#slide-6', 'story-persona': '#slide-12', overview: '#overview' } : {}
  for (const [name, hash] of Object.entries(shots)) {
    const size = name === 'overview' ? '1280,2400' : '1280,800'
    run([`--screenshot=${join(out, name + '.png')}`, `--window-size=${size}`, url + hash])
  }

  // The poster, exported at full resolution straight from its canvas.
  const posterPage = join(work, `poster-${lang}.html`)
  writeFileSync(
    posterPage,
    readFileSync(html, 'utf8').replace(
      '</body>',
      `<script>setTimeout(() => { const c = document.querySelector('canvas'); document.body.innerHTML = '<pre id="png">' + c.toDataURL('image/jpeg', 0.9) + '</pre>' }, 500)</script></body>`,
    ),
  )
  const dom = run(['--dump-dom', '--window-size=1280,800', pathToFileURL(posterPage).href + '#poster']).toString()
  const b64 = /data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/.exec(dom)?.[1]
  if (!b64) throw new Error('poster export failed')
  writeFileSync(join(out, `poster-${lang}.jpg`), Buffer.from(b64, 'base64'))
}

// The terminal summary, colour codes turned into HTML.
const ansi = renderSummary(stats, { lang: 'en', level: 3, reportPath: '/tmp/code-rewind/code-rewind-2025.html', opened: true })
const esc = (/** @type {string} */ s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
let body = ''
let open = 0
for (const part of ansi.split(/(\x1b\[[\d;]*m)/)) {
  const m = /^\x1b\[([\d;]*)m$/.exec(part)
  if (!m) {
    body += esc(part)
    continue
  }
  const code = m[1]
  if (code === '1') (body += '<b>'), open++
  else if (code === '22') body += '</b>'
  else if (code.startsWith('38;2;')) body += `<span style="color:rgb(${code.slice(5).split(';').join(',')})">`
  else if (code === '39') body += '</span>'
}
const term = join(work, 'terminal.html')
writeFileSync(
  term,
  `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;background:#14172b;padding:28px 34px}pre{margin:0;color:#e6e8f2;font:15px/1.45 "SF Mono",Menlo,monospace}.bar{display:flex;gap:8px;margin-bottom:18px}.bar i{width:12px;height:12px;border-radius:50%;background:#3a3f5c}</style><div class="bar"><i></i><i></i><i></i></div><pre><span style="color:#8c92aa">$ npx code-rewind</span>\n${body}</pre>`,
)
run([`--screenshot=${join(out, 'terminal.png')}`, '--window-size=900,560', pathToFileURL(term).href])
console.log('wrote images to', out)
