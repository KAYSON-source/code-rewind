// Record the promo video with headless Chrome (needs Node 22 for its built-in WebSocket).
//   node scripts/video/record.mjs --lang zh --out promo-zh.mp4
//   node scripts/video/record.mjs --lang en --frames 1.5,6,10   (still frames, for checking)
//   node scripts/video/record.mjs --lang en --gif docs/promo.gif   (small GIF for the README; macOS, uses gif.swift)
// Dev-only: not part of the published package.

import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { computeStats } from '../../src/stats.js'
import { demoAi, demoCommits } from '../../src/demo.js'
import { buildReport, scriptJson } from '../../src/report/build.js'
import { STRINGS, fill } from '../../src/i18n.js'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const { values: o } = parseArgs({ options: { lang: { type: 'string', default: 'zh' }, out: { type: 'string' }, frames: { type: 'string' }, gif: { type: 'string' }, fps: { type: 'string', default: '10' }, width: { type: 'string', default: '360' } } })
const lang = /** @type {keyof typeof STRINGS} */ (o.lang && o.lang in STRINGS ? o.lang : 'zh')
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
const work = mkdtempSync(join(tmpdir(), 'code-rewind-video-'))

const year = new Date().getFullYear()
const stats = computeStats(demoCommits(year), { year, who: 'Ada', mode: 'me', repoCount: 5, ai: demoAi() })
const t = STRINGS[lang]

// 1. The poster, drawn by the real report so the video matches it exactly.
const reportPath = join(work, 'poster.html')
writeFileSync(
  reportPath,
  buildReport(stats, { lang, version }).replace(
    '</body>',
    `<script>setTimeout(() => { document.body.innerHTML = '<pre>' + document.querySelector('canvas').toDataURL('image/jpeg', 0.92) + '</pre>' }, 500)</script></body>`,
  ),
)
const dom = execFileSync(chrome, ['--headless=new', '--virtual-time-budget=4000', '--dump-dom', pathToFileURL(reportPath).href + '#poster'], {
  stdio: ['ignore', 'pipe', 'ignore'],
  maxBuffer: 64 * 1024 * 1024,
}).toString()
const poster = /data:image\/jpeg;base64,[A-Za-z0-9+/=]+/.exec(dom)?.[0]
if (!poster) throw new Error('poster export failed')

// 2. Words for the video.
const PROMO_TEXT = {
  en: {
    hook1: `${year} is almost over.`,
    hook2: 'How much code did you actually write?',
    oneCommand: 'One command.',
    reading: 'Reading history 5/5',
    tCommits: 'commits',
    latestLead: 'Your latest night',
    posterSub: 'Download it. Post it.',
    endLead: 'See your own year',
    endPrivacy: 'Runs on your machine. Nothing is uploaded.',
    endFree: 'Free and open source. macOS, Windows, Linux.',
    star: '★ Star it on GitHub',
  },
  zh: {
    hook1: `${year} 年快结束了。`,
    hook2: '你今年到底写了多少代码？',
    oneCommand: '只要一条命令',
    reading: '正在读取提交历史 5/5',
    tCommits: '次提交',
    latestLead: '你最晚的一次提交',
    posterSub: '下载下来，直接发朋友圈',
    endLead: '看看你自己的一年',
    endPrivacy: '全部在本地运行，不上传任何数据',
    endFree: '免费开源，支持 macOS、Windows、Linux',
    star: '★ 去 GitHub 点个 Star',
  },
  ko: {
    hook1: `${year}년도 거의 끝났어요.`,
    hook2: '올해 코드를 얼마나 썼는지 알고 있나요?',
    oneCommand: '명령어 한 줄이면 끝',
    reading: '커밋 기록 읽는 중 5/5',
    tCommits: '커밋',
    latestLead: '가장 늦은 밤의 커밋',
    posterSub: '저장해서 바로 공유하세요',
    endLead: '나의 한 해 보러 가기',
    endPrivacy: '내 컴퓨터에서만 실행돼요. 아무것도 업로드되지 않아요.',
    endFree: '무료 오픈소스. macOS, Windows, Linux 지원.',
    star: '★ GitHub에서 Star 누르기',
  },
}[lang]
const T = {
  ...t,
  ...PROMO_TEXT,
  commitsUnitText: fill(t.posterUnit, { n: stats.totals.commits }),
  commitsAcrossText: fill(t.commitsAcross, {
    repos: stats.totals.repos,
    days: stats.totals.activeDays,
    total: stats.totals.daysElapsed,
  }),
  calendarBusiestText: fill(t.calendarBusiest, {
    date: new Intl.DateTimeFormat(t.locale, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(stats.busiestDay.day + 'T00:00:00Z')),
    n: stats.busiestDay.commits,
  }),
  aiUnitText: fill(t.aiUnit, { n: stats.ai.coAuthored }),
}
const promoPath = join(work, 'promo.html')
writeFileSync(
  promoPath,
  `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{display:block;width:540px;height:960px}</style></head><body><canvas id="c"></canvas>
<script>window.PROMO = ${scriptJson({ stats, strings: T, poster, title: fill(t.titleFor, { who: 'Ada', year }) })}</script>
<script>${readFileSync(join(here, 'promo.js'), 'utf8')}</script></body></html>`,
)

// 3. Drive Chrome over the DevTools protocol.
const port = 9300 + Math.floor(Math.random() * 500)
const proc = spawn(
  chrome,
  [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${join(work, 'profile')}`, '--window-size=600,1000',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--autoplay-policy=no-user-gesture-required', pathToFileURL(promoPath).href,
  ],
  { stdio: 'ignore' },
)
try {
  let target
  for (let i = 0; i < 50 && !target; i++) {
    await new Promise((r) => setTimeout(r, 200))
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      target = list.find((x) => x.type === 'page' && x.url.startsWith('file:'))
    } catch {}
  }
  if (!target) throw new Error('Chrome did not start')
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  /** @type {Map<number, (v: any) => void>} */ const pending = new Map()
  ws.onmessage = (e) => {
    const msg = JSON.parse(String(e.data))
    if (msg.id && pending.has(msg.id)) pending.get(msg.id)?.(msg)
  }
  const send = (/** @type {string} */ method, /** @type {object} */ params = {}) =>
    new Promise((res) => {
      const n = ++id
      pending.set(n, res)
      ws.send(JSON.stringify({ id: n, method, params }))
    })
  const evaluate = async (/** @type {string} */ expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails))
    return r.result?.result?.value
  }
  await new Promise((r) => setTimeout(r, 800))

  if (o.gif) {
    const dir = join(work, 'gif')
    mkdirSync(dir)
    const fps = Number(o.fps)
    const duration = await evaluate('window.DURATION')
    const count = Math.round(duration * fps)
    for (let i = 0; i < count; i++) {
      const url = await evaluate(`window.renderSmall(${i / fps}, ${Number(o.width)})`)
      writeFileSync(join(dir, `f${String(i).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'))
    }
    const file = resolve(o.gif)
    execFileSync('swift', [join(here, 'gif.swift'), dir, file, String(1 / fps)], { stdio: ['ignore', 'inherit', 'ignore'] })
    console.log('wrote', file, count, 'frames')
  } else if (o.frames) {
    for (const s of o.frames.split(',')) {
      const url = await evaluate(`window.renderAt(${Number(s)})`)
      const file = resolve(`frame-${lang}-${s}.jpg`)
      writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'))
      console.log('wrote', file)
    }
  } else {
    console.log(`recording ${await evaluate('window.DURATION')}s…`)
    const { mimeType, data } = await evaluate('window.record()')
    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm'
    const file = resolve(o.out ?? `code-rewind-promo-${lang}.${ext}`)
    writeFileSync(file, Buffer.from(data, 'base64'))
    console.log('wrote', file, mimeType)
  }
  ws.close()
} finally {
  proc.kill()
  setTimeout(() => rmSync(work, { recursive: true, force: true }), 500)
}
