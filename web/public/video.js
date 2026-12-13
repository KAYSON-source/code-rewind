/* code-rewind video: a vertical (1080x1920) animation drawn on a canvas in the
   report's two-ink riso style. render(t) is a pure function of time, so any frame
   can be drawn on its own; record() plays it in real time into a MediaRecorder.

   Two cuts: the promo (scripts/video/record.mjs, data in window.PROMO) and the
   personal one the report records in the reader's browser (P.personal). */
;(() => {
  'use strict'

function createVideo(canvas, P) {
  const S = P.stats
  const fillText = (tpl, vars) =>
    tpl
      .replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (m, k, one, other) => (k in vars ? (Number(String(vars[k]).replace(/[^\d.]/g, '')) === 1 ? one : other) : m))
      .replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
  const T0 = P.strings
  const T = {
    ...T0,
    commitsUnitText: fillText(T0.posterUnit, { n: S.totals.commits }),
    commitsAcrossText: fillText(S.totals.repos > 1 ? T0.commitsAcross : T0.commitsAcrossOne, { repos: S.totals.repos, days: S.totals.activeDays, total: S.totals.daysElapsed || S.totals.daysInYear }),
    calendarBusiestText: S.busiestDay.day
      ? fillText(T0.calendarBusiest, {
          date: new Intl.DateTimeFormat(T0.locale, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(S.busiestDay.day + 'T00:00:00Z')),
          n: S.busiestDay.commits,
        })
      : '',
    aiUnitText: fillText(T0.aiUnit, { n: S.ai.coAuthored }),
  }
  const W = 1080
  const H = 1920
  const M = 96

  const PAPER = '#eceff3'
  const PAPER_DEEP = '#dfe3ea'
  const BLUE = '#2a46e8'
  const INK = '#1b2a8f'
  const PINK = '#ff3d9a'
  const FAINT = '#c3c9d8'
  const MUTED = '#5b6492'
  const DISPLAY = '"Avenir Next Condensed", "Bahnschrift", "Roboto Condensed", "PingFang SC", "Microsoft YaHei", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
  const TEXT = '"Avenir Next", "Segoe UI", "PingFang SC", "Microsoft YaHei", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
  const MONO = '"SF Mono", Menlo, Consolas, monospace'

  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  // ---------- helpers ----------

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
  const prog = (t, a, b) => clamp((t - a) / (b - a))
  const easeOut = (x) => 1 - Math.pow(1 - x, 3)
  const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
  const easeBack = (x) => {
    const c1 = 1.70158
    const c3 = c1 + 1
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
  }
  const nf = (n) => new Intl.NumberFormat(T.locale).format(n)
  const fill = (tpl, vars) =>
    tpl
      .replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (m, k, one, other) => (k in vars ? (Number(String(vars[k]).replace(/[^\d.]/g, '')) === 1 ? one : other) : m))
      .replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
  const fmtDay = (d) => new Intl.DateTimeFormat(T.locale, { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'))
  const clock = (h, m = 0) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`

  function font(weight, size, family) {
    ctx.font = `${weight} ${size}px ${family}`
  }

  function fit(text, weight, family, max, width) {
    let size = max
    font(weight, size, family)
    while (size > 16 && ctx.measureText(text).width > width) {
      size -= 2
      font(weight, size, family)
    }
    return size
  }

  /** Text that fades and slides up into place between a and a+dur. */
  function textIn(text, x, y, t, a, { size = 56, weight = 500, family = TEXT, color = INK, align = 'left', dur = 0.45, maxWidth = W - 2 * M } = {}) {
    const p = easeOut(prog(t, a, a + dur))
    if (p <= 0) return
    ctx.save()
    ctx.globalAlpha = p
    ctx.fillStyle = color
    ctx.textAlign = align
    fit(text, weight, family, size, maxWidth)
    ctx.fillText(text, x, y + (1 - p) * 40)
    ctx.restore()
  }

  /** Wrap text to lines no wider than width (CJK breaks anywhere, Latin at spaces). */
  function wrap(text, width) {
    const tokens = text.match(/[　-鿿＀-￯]|[^\s　-鿿＀-￯]+\s*|\s+/g) || []
    const lines = []
    let line = ''
    for (const tok of tokens) {
      if (line && ctx.measureText(line + tok).width > width) {
        lines.push(line.trimEnd())
        line = tok.trimStart()
      } else line += tok
    }
    if (line) lines.push(line.trimEnd())
    return lines
  }

  function paragraphIn(text, x, y, t, a, { size = 48, weight = 500, color = INK, lineHeight = 1.4, width = W - 2 * M, align = 'left' } = {}) {
    const p = easeOut(prog(t, a, a + 0.45))
    ctx.save()
    font(weight, size, TEXT)
    const lines = wrap(text, width)
    if (p > 0) {
      ctx.globalAlpha = p
      ctx.fillStyle = color
      ctx.textAlign = align
      lines.forEach((l, i) => ctx.fillText(l, x, y + i * size * lineHeight + (1 - p) * 40))
    }
    ctx.restore()
    // Where the next block can start.
    return y + (lines.length - 1) * size * lineHeight
  }

  /** The signature: blue ink over a pink plate that slides out of register. */
  function overprint(text, x, y, t, a, { size = 300, max = W - 2 * M, align = 'left', weight = 800 } = {}) {
    const p = prog(t, a, a + 0.6)
    if (p <= 0) return
    const s = fit(text, weight, DISPLAY, size, max)
    const e = easeOut(p)
    ctx.save()
    ctx.textAlign = align
    ctx.globalAlpha = clamp(p * 3)
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = PINK
    ctx.fillText(text, x + s * 0.05 * e, y + s * 0.035 * e)
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = BLUE
    ctx.fillText(text, x, y + (1 - e) * 24)
    ctx.restore()
  }

  function lead(text, t, y = 470) {
    textIn(text, M, y, t, 0.05, { size: 60, weight: 500 })
  }

  // ---------- paper ----------

  const grain = (() => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const g = c.getContext('2d')
    const img = g.createImageData(W, H)
    let seed = 11
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647
      const v = seed / 2147483647
      img.data[i] = 30
      img.data[i + 1] = 40
      img.data[i + 2] = 110
      img.data[i + 3] = v > 0.55 ? (v - 0.55) * 46 : 0
    }
    g.putImageData(img, 0, 0)
    return c
  })()

  // The poster: an image URL (promo) or a canvas the report has drawn it on.
  let poster = P.poster
  let posterReady = Promise.resolve()
  if (typeof P.poster === 'string') {
    poster = new Image()
    posterReady = new Promise((res) => {
      poster.onload = res
      poster.onerror = res
    })
    poster.src = P.poster
  }
  const posterOk = () => poster && (poster.naturalWidth || poster.width)

  // ---------- scenes ----------

  const SCENES = P.personal
    ? [
        { d: 2.8, draw: intro },
        { d: 3.0, draw: commits },
        { d: 3.4, draw: calendar },
        S.latestNight && { d: 3.2, draw: night },
        S.ai.coAuthored > 0 && { d: 3.2, draw: ai },
        { d: 2.8, draw: persona },
        { d: 3.0, draw: posterScene },
        { d: 3.4, draw: personalEnd },
      ].filter(Boolean)
    : [
        { d: 2.8, draw: hook },
        { d: 3.8, draw: terminal },
        { d: 3.0, draw: commits },
        { d: 3.4, draw: calendar },
        { d: 3.2, draw: night },
        { d: 3.2, draw: ai },
        { d: 2.8, draw: persona },
        { d: 3.0, draw: posterScene },
        { d: 3.6, draw: endCard },
      ]
  let acc = 0
  for (const s of SCENES) {
    s.start = acc
    acc += s.d
  }
  const DURATION = acc

  function hook(t) {
    overprint(T.hook1, M, 900, t, 0.15, { size: 170 })
    paragraphIn(T.hook2, M, 1060, t, 1.0, { size: 72, weight: 600 })
  }

  function intro(t) {
    overprint(String(S.year), M - 10, 880, t, 0.15, { size: 400 })
    paragraphIn(P.title, M, 1040, t, 0.9, { size: 84, weight: 700 })
  }

  function terminal(t) {
    overprint(T.oneCommand, M, 500, t, 0.05, { size: 150 })
    const x = M
    const y = 640
    const w = W - 2 * M
    const h = 860
    const p = easeOut(prog(t, 0, 0.4))
    ctx.save()
    ctx.globalAlpha = p
    ctx.translate(0, (1 - p) * 60)
    ctx.fillStyle = BLUE
    roundRect(x + 14, y + 14, w, h, 28)
    ctx.fill()
    ctx.fillStyle = INK
    roundRect(x, y, w, h, 28)
    ctx.fill()
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = 'rgba(236,239,243,0.35)'
      ctx.beginPath()
      ctx.arc(x + 48 + i * 36, y + 46, 11, 0, Math.PI * 2)
      ctx.fill()
    }
    const cmd = 'npx code-rewind'
    const typed = Math.floor(clamp((t - 0.45) / 1.1) * cmd.length)
    font(600, 50, MONO)
    ctx.fillStyle = PINK
    ctx.fillText('$', x + 48, y + 150)
    ctx.fillStyle = PAPER
    ctx.fillText(cmd.slice(0, typed), x + 92, y + 150)
    if (t < 1.75 && Math.floor(t * 3) % 2 === 0) {
      const cw = ctx.measureText(cmd.slice(0, typed)).width
      ctx.fillRect(x + 96 + cw, y + 112, 26, 48)
    }
    font(500, 36, MONO)
    if (t > 1.8 && t < 2.15) {
      ctx.fillStyle = 'rgba(236,239,243,0.55)'
      ctx.fillText(T.reading, x + 48, y + 240)
    }
    if (t >= 2.1) {
      const q = (a) => easeOut(prog(t, a, a + 0.3))
      ctx.globalAlpha = p * q(2.1)
      font(700, 40, MONO)
      ctx.fillStyle = PAPER
      ctx.fillText(P.title, x + 48, y + 250)
      ctx.globalAlpha = p * q(2.25)
      font(500, 34, MONO)
      ctx.fillStyle = '#8fa4ff'
      ctx.fillText(`${nf(S.totals.commits)} ${T.tCommits}`, x + 48, y + 320)
      ctx.fillStyle = PINK
      if (!S.web) ctx.fillText(`+${nf(S.totals.additions)} −${nf(S.totals.deletions)}`, x + 48, y + 370)
      // mini calendar, sweeping in
      const max = Math.max(1, ...Object.values(S.daily))
      const start = Date.UTC(S.year, 0, 1)
      const first = new Date(start).getUTCDay()
      const cell = (w - 96) / 53
      const shown = clamp((t - 2.35) / 0.9) * S.totals.daysInYear
      ctx.globalAlpha = p
      for (let i = 0; i < shown; i++) {
        const day = new Date(start + i * 86400000).toISOString().slice(0, 10)
        const n = S.daily[day] || 0
        const cx = x + 48 + Math.floor((i + first) / 7) * cell + cell / 2
        const cy = y + 430 + ((i + first) % 7) * cell + cell / 2
        ctx.fillStyle = !n ? 'rgba(236,239,243,0.2)' : n === max ? PINK : '#7088ff'
        ctx.beginPath()
        ctx.arc(cx, cy, n ? cell * (0.18 + 0.28 * Math.sqrt(n / max)) : cell * 0.1, 0, Math.PI * 2)
        ctx.fill()
      }
      const rowY = y + 430 + 7 * cell + 90
      const rows = [
        [T.tPeak, clock(S.peakHour)],
        S.web ? [T.ovRepos, String(S.totals.repos)] : [T.tTopLang, S.languages[0]?.name ?? ''],
        [T.tPersona, T.personas[S.persona.primary][0]],
      ]
      rows.forEach(([k, v], i) => {
        ctx.globalAlpha = p * q(2.7 + i * 0.15)
        font(500, 34, MONO)
        ctx.fillStyle = 'rgba(236,239,243,0.6)'
        ctx.fillText(k, x + 48, rowY + i * 60)
        font(700, 34, MONO)
        ctx.fillStyle = i === 2 ? PINK : PAPER
        ctx.fillText(v, x + 400, rowY + i * 60)
      })
    }
    ctx.restore()
  }

  function commits(t) {
    lead(T.commitsLead, t, 700)
    const n = Math.round(S.totals.commits * easeOut(prog(t, 0.2, 1.6)))
    overprint(nf(n), M - 8, 1080, t, 0.2, { size: 420 })
    textIn(T.commitsUnitText, M, 1250, t, 0.5, { size: 96, weight: 700, family: DISPLAY, color: PINK })
    paragraphIn(T.commitsAcrossText, M, 1380, t, 1.4, { size: 46 })
  }

  function calendar(t) {
    lead(T.calendarLead, t, 430)
    const start = Date.UTC(S.year, 0, 1)
    const first = new Date(start).getUTCDay()
    const days = S.totals.daysInYear
    const max = Math.max(1, ...Object.values(S.daily))
    const half = 27
    const cell = (W - 2 * M) / half
    const tops = [610, 960]
    // month labels
    let lastMonth = -1
    font(500, 26, TEXT)
    ctx.fillStyle = MUTED
    for (let i = 0; i < days; i++) {
      const date = new Date(start + i * 86400000)
      const col = Math.floor((i + first) / 7)
      if (date.getUTCMonth() !== lastMonth) {
        lastMonth = date.getUTCMonth()
        const blk = col < half ? 0 : 1
        const cx = M + (col - blk * half) * cell
        ctx.globalAlpha = easeOut(prog(t, 0.1, 0.5))
        ctx.fillText(T.months[lastMonth], cx, tops[blk] - 22)
      }
    }
    ctx.globalAlpha = 1
    let busiest = null
    for (let i = 0; i < days; i++) {
      const day = new Date(start + i * 86400000).toISOString().slice(0, 10)
      const n = S.daily[day] || 0
      const col = Math.floor((i + first) / 7)
      const blk = col < half ? 0 : 1
      const cx = M + (col - blk * half) * cell + cell / 2
      const cy = tops[blk] + ((i + first) % 7) * cell + cell / 2
      const appear = 0.25 + (i / days) * 1.5
      const p = prog(t, appear, appear + 0.28)
      if (p <= 0) continue
      const s = easeBack(p)
      ctx.fillStyle = !n ? FAINT : n === max ? PINK : BLUE
      ctx.beginPath()
      ctx.arc(cx, cy, Math.max(0, (n ? cell * (0.15 + 0.3 * Math.sqrt(n / max)) : cell * 0.08) * s), 0, Math.PI * 2)
      ctx.fill()
      if (n === max && !busiest) busiest = [cx, cy]
    }
    if (busiest && t > 2.0) {
      const k = ((t - 2.0) % 0.9) / 0.9
      ctx.strokeStyle = PINK
      ctx.lineWidth = 5
      ctx.globalAlpha = 1 - k
      ctx.beginPath()
      ctx.arc(busiest[0], busiest[1], cell * (0.5 + k * 1.6), 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    paragraphIn(T.calendarBusiestText, M, 1360, t, 2.0, { size: 52, weight: 600 })
  }

  function night(t) {
    lead(T.latestNightLead, t, 430)
    const ln = S.latestNight
    overprint(clock(ln.hour, ln.minute), M - 6, 740, t, 0.15, { size: 300 })
    textIn(fmtDay(ln.day), M, 830, t, 0.5, { size: 46, color: MUTED })
    // the commit message, as a quote
    const p = easeOut(prog(t, 0.9, 1.35))
    if (p > 0) {
      ctx.save()
      ctx.globalAlpha = p
      font(700, 76, TEXT)
      const msg = ln.subject
      const w = ctx.measureText(msg).width + 80
      const x = M + (1 - p) * -60
      ctx.fillStyle = PAPER_DEEP
      ctx.fillRect(x, 900, w, 130)
      ctx.fillStyle = PINK
      ctx.fillRect(x, 900, 10, 130)
      ctx.fillStyle = INK
      ctx.fillText(msg, x + 44, 990)
      ctx.restore()
    }
    // radial clock
    const cx = W / 2
    const cy = 1440
    const inner = 96
    const len = 210
    const max = Math.max(1, ...S.byHour)
    const g = easeOut(prog(t, 0.3, 1.5))
    for (let h = 0; h < 24; h++) {
      const a = (h / 24) * Math.PI * 2 - Math.PI / 2
      const l = 6 + (S.byHour[h] / max) * len * g
      ctx.strokeStyle = h === S.peakHour ? PINK : S.byHour[h] ? BLUE : FAINT
      ctx.lineWidth = 22
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner)
      ctx.lineTo(cx + Math.cos(a) * (inner + l), cy + Math.sin(a) * (inner + l))
      ctx.stroke()
    }
    ctx.globalAlpha = g
    font(600, 30, TEXT)
    ctx.fillStyle = MUTED
    ctx.textAlign = 'center'
    ;[0, 6, 12, 18].forEach((h) => {
      const a = (h / 24) * Math.PI * 2 - Math.PI / 2
      ctx.fillText(String(h), cx + Math.cos(a) * (inner - 34), cy + Math.sin(a) * (inner - 34) + 10)
    })
    ctx.textAlign = 'left'
    ctx.globalAlpha = 1
  }

  function ai(t) {
    lead(T.aiLead, t, 430)
    const n = Math.round(S.ai.coAuthored * easeOut(prog(t, 0.2, 1.4)))
    overprint(nf(n), M - 8, 820, t, 0.2, { size: 360 })
    paragraphIn(T.aiUnitText, M, 930, t, 0.6, { size: 60, weight: 700, color: PINK })
    const cards = [['Claude Code', 'claude'], ['Codex', 'codex'], ['Gemini CLI', 'gemini'], ['Qwen Code', 'qwen'], ['OpenCode', 'opencode'], ['Aider', 'aider']]
      .map(([name, key]) => [name, S.ai[key]])
      .filter(([, v]) => v)
      .sort((a, b) => b[1].sessions - a[1].sessions)
      .slice(0, 2)
    cards.forEach(([name, v], i) => {
      const a = 1.2 + i * 0.25
      const p = easeOut(prog(t, a, a + 0.4))
      if (p <= 0) return
      const y = 1110 + i * 230
      ctx.save()
      ctx.globalAlpha = p
      ctx.translate((1 - p) * 80, 0)
      ctx.strokeStyle = BLUE
      ctx.lineWidth = 5
      ctx.strokeRect(M, y, W - 2 * M, 190)
      font(600, 40, TEXT)
      ctx.fillStyle = MUTED
      ctx.fillText(name, M + 40, y + 70)
      font(800, 84, DISPLAY)
      ctx.fillStyle = BLUE
      ctx.fillText(fill(T.aiSessions, { n: nf(v.sessions) }), M + 40, y + 158)
      font(600, 40, TEXT)
      ctx.fillStyle = MUTED
      ctx.textAlign = 'right'
      ctx.fillText(fill(T.aiTokens, { n: new Intl.NumberFormat(T.locale, { notation: 'compact', maximumFractionDigits: 1 }).format(v.tokens.total) }), W - M - 40, y + 150)
      ctx.restore()
    })
  }

  function persona(t) {
    lead(T.personaLead, t, 730)
    const [name, desc] = T.personas[S.persona.primary]
    const p = prog(t, 0.3, 0.75)
    if (p > 0) {
      const s = 2.2 - 1.2 * easeBack(p)
      ctx.save()
      ctx.globalAlpha = clamp(p * 4)
      ctx.translate(M + 20, 950)
      ctx.rotate((-3 * Math.PI) / 180)
      ctx.scale(s, s)
      const size = fit(name, 800, DISPLAY, 150, W - 2 * M - 120)
      const tw = ctx.measureText(name).width
      const pw = tw + size * 0.6
      const ph = size * 1.3
      ctx.fillStyle = BLUE
      ctx.fillRect(12, -ph / 2 + 12, pw, ph)
      ctx.fillStyle = PINK
      ctx.fillRect(0, -ph / 2, pw, ph)
      ctx.fillStyle = PAPER
      ctx.fillText(name, size * 0.3, size * 0.36)
      ctx.restore()
    }
    paragraphIn(desc, M, 1200, t, 0.9, { size: 50 })
    const others = S.persona.badges.filter((b) => b !== S.persona.primary).slice(0, 3)
    let x = M
    others.forEach((b, i) => {
      const a = 1.3 + i * 0.18
      const q = easeOut(prog(t, a, a + 0.35))
      if (q <= 0) return
      const label = T.personas[b][0]
      font(600, 40, TEXT)
      const w = ctx.measureText(label).width + 64
      if (x + w > W - M) return
      ctx.save()
      ctx.globalAlpha = q
      ctx.strokeStyle = BLUE
      ctx.lineWidth = 4
      roundRect(x, 1330 + (1 - q) * 30, w, 76, 38)
      ctx.stroke()
      ctx.fillStyle = BLUE
      ctx.fillText(label, x + 32, 1381 + (1 - q) * 30)
      ctx.restore()
      x += w + 20
    })
  }

  function posterScene(t) {
    lead(T.posterLead, t, 340)
    const p = easeOut(prog(t, 0.1, 0.9))
    const scale = 0.8
    const pw = 1080 * scale
    const ph = 1350 * scale
    const x = (W - pw) / 2
    const y = 430 + (1 - p) * 1300
    ctx.save()
    ctx.translate(x + pw / 2, y + ph / 2)
    ctx.rotate(((4 - 5.5 * p) * Math.PI) / 180)
    ctx.fillStyle = BLUE
    ctx.fillRect(-pw / 2 + 18, -ph / 2 + 18, pw, ph)
    if (posterOk()) ctx.drawImage(poster, -pw / 2, -ph / 2, pw, ph)
    ctx.strokeStyle = FAINT
    ctx.lineWidth = 2
    ctx.strokeRect(-pw / 2, -ph / 2, pw, ph)
    ctx.restore()
    if (T.posterSub) textIn(T.posterSub, W / 2, 1660, t, 1.1, { size: 54, weight: 600, align: 'center' })
  }

  function personalEnd(t) {
    overprint(fillText(T.videoEndLead, { year: S.year }), M, 900, t, 0.05, { size: 130 })
    paragraphIn(T.videoEndSub, M, 1040, t, 0.6, { size: 54, weight: 600 })
    commandPill(t, 1270, 0.9)
    textIn('github.com/KAYSON-source/code-rewind', W / 2, 1490, t, 1.3, { size: 40, weight: 600, color: MUTED, align: 'center' })
  }

  function endCard(t) {
    overprint(T.endLead, M, 700, t, 0.05, { size: 130 })
    commandPill(t, 900, 0.35)
    const below = paragraphIn(T.endPrivacy, W / 2, 1130, t, 0.9, { size: 52, weight: 600, align: 'center' })
    paragraphIn(T.endFree, W / 2, below + 80, t, 1.1, { size: 42, color: MUTED, align: 'center' })
    textIn('github.com/KAYSON-source/code-rewind', W / 2, 1500, t, 1.4, { size: 44, weight: 600, color: BLUE, align: 'center' })
    textIn(T.star, W / 2, 1580, t, 1.6, { size: 44, weight: 700, color: PINK, align: 'center' })
  }

  function commandPill(t, y, a) {
    const p = easeBack(prog(t, a, a + 0.45))
    if (p > 0) {
      ctx.save()
      ctx.translate(W / 2, y)
      ctx.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p)
      ctx.globalAlpha = clamp(p)
      font(700, 74, MONO)
      const label = 'npx code-rewind'
      const w = ctx.measureText(label).width + 140
      ctx.fillStyle = PINK
      roundRect(-w / 2 + 12, -70 + 12, w, 140, 70)
      ctx.fill()
      ctx.fillStyle = BLUE
      roundRect(-w / 2, -70, w, 140, 70)
      ctx.fill()
      ctx.fillStyle = PAPER
      ctx.textAlign = 'center'
      ctx.fillText(label, 0, 26)
      ctx.restore()
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
  }

  // ---------- frame ----------

  function chrome(t, index) {
    // progress ticks, like the report's story
    const n = SCENES.length
    const gap = 8
    const tw = (W - 2 * M - gap * (n - 1)) / n
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i < index ? BLUE : i === index ? PINK : FAINT
      ctx.fillRect(M + i * (tw + gap), 80, tw, 7)
    }
    font(700, 36, TEXT)
    ctx.fillStyle = MUTED
    ctx.fillText('code-rewind', M, 160)
    ctx.textAlign = 'right'
    ctx.fillText(String(S.year), W - M, 160)
    ctx.textAlign = 'left'
  }

  /** Pink then blue plates wiping upward across a scene change. */
  function wipe(t) {
    for (let i = 1; i < SCENES.length; i++) {
      const b = SCENES[i].start
      const k = (t - (b - 0.18)) / 0.36
      if (k < 0 || k > 1) continue
      const top = H * (1 - easeInOut(clamp(k * 2)))
      const bottom = H * (1 - easeInOut(clamp(k * 2 - 1)))
      ctx.fillStyle = PINK
      ctx.fillRect(0, top, W, bottom - top)
      ctx.globalCompositeOperation = 'multiply'
      ctx.fillStyle = BLUE
      ctx.fillRect(0, top + 26, W, Math.max(0, bottom - top - 52))
      ctx.globalCompositeOperation = 'source-over'
    }
  }

  function render(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, W, H)
    let index = SCENES.length - 1
    for (let i = 0; i < SCENES.length; i++) {
      if (t < SCENES[i].start + SCENES[i].d) {
        index = i
        break
      }
    }
    const scene = SCENES[index]
    chrome(t, index)
    ctx.save()
    scene.draw(Math.min(t - scene.start, scene.d))
    ctx.restore()
    wipe(t)
    if (grainOn) {
      ctx.globalCompositeOperation = 'multiply'
      ctx.drawImage(grain, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
    }
  }
  // Grain is noise, and noise makes GIFs huge: the GIF export turns it off.
  let grainOn = true

  // ---------- entry points ----------

  const renderAt = async (t) => {
    await posterReady
    render(t)
    return canvas.toDataURL('image/jpeg', 0.85)
  }

  /** A small, grain-free PNG frame, for the README GIF. */
  const renderSmall = async (t, width) => {
    await posterReady
    grainOn = false
    render(t)
    grainOn = true
    const small = document.createElement('canvas')
    small.width = width
    small.height = Math.round((width * H) / W)
    const g = small.getContext('2d')
    g.imageSmoothingQuality = 'high'
    g.drawImage(canvas, 0, 0, small.width, small.height)
    return small.toDataURL('image/png')
  }

  /** The best format this browser records: MP4 where it can, WebM otherwise. */
  const mimeType = () =>
    typeof MediaRecorder === 'undefined' || !canvas.captureStream
      ? null
      : ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? null

  /** Play the whole video in real time into a MediaRecorder; resolves with a Blob. */
  const record = async ({ onProgress } = {}) => {
    await posterReady
    await document.fonts.ready
    const type = mimeType()
    if (!type) throw new Error('MediaRecorder is not available')
    const stream = canvas.captureStream(30)
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: P.personal ? 8_000_000 : 14_000_000 })
    const chunks = []
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    const done = new Promise((res) => (rec.onstop = res))
    render(0)
    rec.start(1000)
    const t0 = performance.now()
    await new Promise((res) => {
      const frame = () => {
        const t = (performance.now() - t0) / 1000
        render(Math.min(t, DURATION))
        onProgress?.(Math.min(1, t / DURATION))
        if (t < DURATION + 0.3) requestAnimationFrame(frame)
        else res()
      }
      requestAnimationFrame(frame)
    })
    rec.stop()
    await done
    stream.getTracks().forEach((tr) => tr.stop())
    return new Blob(chunks, { type: type.split(';')[0] })
  }

  render(0)
  return { DURATION, render, renderAt, renderSmall, record, mimeType }
}

window.RewindVideo = createVideo

// The promo page made by scripts/video/record.mjs.
if (window.PROMO) {
  const v = createVideo(document.getElementById('c'), window.PROMO)
  window.DURATION = v.DURATION
  window.renderAt = v.renderAt
  window.renderSmall = v.renderSmall
  window.record = async () => {
    const blob = await v.record()
    const buf = new Uint8Array(await blob.arrayBuffer())
    let bin = ''
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000))
    return { mimeType: v.mimeType(), data: btoa(bin) }
  }
}
})()
