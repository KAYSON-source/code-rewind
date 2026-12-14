import { drawSignal } from './signal.js'

// A 1080 × 1920 timeline rendered and recorded entirely in the browser.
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

  const BLACK = '#030303'
  const PANEL = '#1b1b1b'
  const WHITE = '#fafafa'
  const INK = '#f4f4f4'
  const ORANGE = '#ff6115'
  const FAINT = '#454545'
  const MUTED = '#bababa'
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


  function headline(text, x, y, t, a, { size = 300, max = W - 2 * M, align = 'left', weight = 800 } = {}) {
    const p = prog(t, a, a + 0.6)
    if (p <= 0) return
    fit(text, weight, DISPLAY, size, max)
    const e = easeOut(p)
    ctx.save()
    ctx.textAlign = align
    ctx.globalAlpha = clamp(p * 3)
    ctx.translate(0, (1-e)*64)
    ctx.fillStyle = WHITE
    ctx.fillText(text, x, y + (1 - e) * 24)
    ctx.restore()
  }

  function lead(text, t, y = 470) {
    textIn(text, M, y, t, 0.05, { size: 60, weight: 500 })
  }

  const waves=document.createElement('canvas')
  waves.width=W
  waves.height=430
  drawSignal(waves.getContext('2d'),W,waves.height,P.model)
  const poster=P.poster

  const SCENES = [
        { d: 2.8, draw: intro },
        { d: 3.0, draw: commits },
        { d: 3.4, draw: calendar },
        S.latestNight && { d: 3.2, draw: night },
        S.ai.coAuthored > 0 && { d: 3.2, draw: ai },
        { d: 2.8, draw: persona },
        { d: 3.0, draw: posterScene },
        { d: 3.4, draw: personalEnd },
      ].filter(Boolean)
  let acc = 0
  for (const s of SCENES) {
    s.start = acc
    acc += s.d
  }
  const DURATION = acc

  function intro(t) {
    textIn('@'+S.who, M, 520, t, 0.05, { size: 56, color: ORANGE })
    headline(String(S.year), M - 10, 915, t, 0.15, { size: 400 })
    paragraphIn(fillText(T.title,{year:S.year}), M, 1060, t, 0.75, { size: 74, weight: 700 })
  }

  function commits(t) {
    lead(T.commitsLead, t, 700)
    const n = Math.round(S.totals.commits * easeOut(prog(t, 0.2, 1.6)))
    headline(nf(n), M - 8, 1080, t, 0.2, { size: 420 })
    textIn(T.commitsUnitText, M, 1250, t, 0.5, { size: 96, weight: 700, family: DISPLAY, color: ORANGE })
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
      ctx.fillStyle = !n ? FAINT : n === max ? ORANGE : WHITE
      ctx.beginPath()
      ctx.arc(cx, cy, Math.max(0, (n ? cell * (0.15 + 0.3 * Math.sqrt(n / max)) : cell * 0.08) * s), 0, Math.PI * 2)
      ctx.fill()
      if (n === max && !busiest) busiest = [cx, cy]
    }
    if (busiest && t > 2.0) {
      const k = ((t - 2.0) % 0.9) / 0.9
      ctx.strokeStyle = ORANGE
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
    headline(clock(ln.hour, ln.minute), M - 6, 740, t, 0.15, { size: 300 })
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
      ctx.fillStyle = PANEL
      ctx.fillRect(x, 900, w, 130)
      ctx.fillStyle = ORANGE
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
      ctx.strokeStyle = h === S.peakHour ? ORANGE : S.byHour[h] ? WHITE : FAINT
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
    headline(nf(n), M - 8, 820, t, 0.2, { size: 360 })
    paragraphIn(T.aiUnitText, M, 930, t, 0.6, { size: 60, weight: 700, color: ORANGE })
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
      ctx.strokeStyle = WHITE
      ctx.lineWidth = 5
      ctx.strokeRect(M, y, W - 2 * M, 190)
      font(600, 40, TEXT)
      ctx.fillStyle = MUTED
      ctx.fillText(name, M + 40, y + 70)
      font(800, 84, DISPLAY)
      ctx.fillStyle = WHITE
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
    headline(name,M,1000,t,.22,{size:176})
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
      ctx.strokeStyle = WHITE
      ctx.lineWidth = 4
      roundRect(x, 1330 + (1 - q) * 30, w, 76, 38)
      ctx.stroke()
      ctx.fillStyle = WHITE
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
    ctx.shadowColor="#ff5c0b44"
    ctx.shadowBlur=65
    ctx.drawImage(poster, -pw / 2, -ph / 2, pw, ph)
    ctx.strokeStyle = FAINT
    ctx.lineWidth = 2
    ctx.strokeRect(-pw / 2, -ph / 2, pw, ph)
    ctx.restore()
  }

  function personalEnd(t) {
    headline(fillText(T.videoEndLead, { year: S.year }), M, 900, t, 0.05, { size: 130 })
    textIn('code-rewind.xmwhy66.workers.dev', M,1050,t,.5,{size:42,color:ORANGE,family:MONO})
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
      ctx.fillStyle = i < index ? WHITE : i === index ? ORANGE : FAINT
      ctx.fillRect(M + i * (tw + gap), 80, tw, 7)
    }
    font(700, 36, TEXT)
    ctx.fillStyle = MUTED
    ctx.fillText('code-rewind', M, 160)
    ctx.textAlign = 'right'
    ctx.fillText(String(S.year), W - M, 160)
    ctx.textAlign = 'left'
  }

  // A moving edge, with the scene switch hidden at peak coverage.
  function wipe(t) {
    for(const {start} of SCENES.slice(1)){
      const u=(t-start)/.32
      if(Math.abs(u)>1)continue
      const k=1-easeInOut(Math.abs(u))
      const y=u<0?H*(1-k):0
      ctx.fillStyle='#090807'
      ctx.fillRect(0,y,W,H*k)
      ctx.shadowColor=ORANGE;ctx.shadowBlur=52
      ctx.fillStyle=ORANGE
      ctx.fillRect(0,u<0?y:H*k,W,6)
      ctx.shadowBlur=0
    }
  }

  function render(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = BLACK
    ctx.fillRect(0, 0, W, H)
    let index = SCENES.length - 1
    for (let i = 0; i < SCENES.length; i++) {
      if (t < SCENES[i].start + SCENES[i].d) {
        index = i
        break
      }
    }
    const scene = SCENES[index]
    const dy=scene.draw===intro || scene.draw===personalEnd ? 480 : 230
    const height=dy*(.9+.1*Math.sin(t*1.9))*easeOut(prog(t,0,1.1))
    ctx.globalAlpha=dy===480?1:.6
    ctx.drawImage(waves,0,H-height,W,height)
    ctx.globalAlpha=1
    chrome(t, index)
    ctx.save()
    scene.draw(Math.min(t - scene.start, scene.d))
    ctx.restore()
    wipe(t)
  }

  /** The best format this browser records: MP4 where it can, WebM otherwise. */
  const mimeType = () =>
    typeof MediaRecorder === 'undefined' || !canvas.captureStream
      ? null
      : ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? null

  /** Play the whole video in real time into a MediaRecorder; resolves with a Blob. */
  const record = async ({ onProgress, signal } = {}) => {
    await document.fonts.ready
    const type = mimeType()
    if (!type) throw new Error('MediaRecorder is not available')
    const stream = canvas.captureStream(30)
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 })
    const chunks = []
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    const done = new Promise((res) => (rec.onstop = res))
    try {
      render(0)
      rec.start(1000)
      const t0 = performance.now()
      await new Promise((resolve, reject) => {
        let frameId
        const finish = () => {
          cancelAnimationFrame(frameId)
          resolve()
        }
        rec.onerror = (event) => {
          cancelAnimationFrame(frameId)
          reject(event.error)
        }
        signal?.addEventListener('abort', finish, { once:true })
        const frame = () => {
          if (signal?.aborted) return finish()
          try {
            const t = (performance.now() - t0) / 1000
            render(Math.min(t, DURATION))
            onProgress?.(Math.min(1, t / DURATION))
            if (t < DURATION + 0.3) frameId = requestAnimationFrame(frame)
            else finish()
          } catch (err) {
            reject(err)
          }
        }
        frame()
      })
      rec.stop()
      await done
      if (!chunks.length) throw new Error('Empty video recording')
    } finally {
      if(rec.state!=="inactive")rec.stop()
      stream.getTracks().forEach((tr) => tr.stop())
    }
    return new Blob(chunks, { type: type.split(';')[0] })
  }

  render(0)
  return { DURATION, render, record, mimeType }
}

export { createVideo }
