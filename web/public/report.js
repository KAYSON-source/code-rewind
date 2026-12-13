/* code-rewind report: story slides, an overview page, and a downloadable poster.
   Plain browser JavaScript; all data comes from window.REWIND. */
;(() => {
  'use strict'

  const R = window.REWIND
  const S = R.stats
  // A shared demo page follows the visitor's browser language.
  const LANGS = Object.keys(R.strings)
  const browserLang = (navigator.language || '').slice(0, 2).toLowerCase()
  let lang = R.autoLang && LANGS.includes(browserLang) ? browserLang : R.lang
  let t = R.strings[lang]
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const story = document.getElementById('story')
  const slidesEl = story.querySelector('.slides')
  const ticksEl = story.querySelector('.ticks')
  const overview = document.getElementById('overview')

  // ---------- formatting ----------

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const isOne = (v) => Number(String(v).replace(/[^\d.]/g, '')) === 1
  const fill = (tpl, vars) =>
    tpl
      .replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (m, k, one, other) => (k in vars ? (isOne(vars[k]) ? one : other) : m))
      .replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
  const nf = (n) => new Intl.NumberFormat(t.locale).format(n)
  const compact = (n) => new Intl.NumberFormat(t.locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n)
  const pct = (x) => new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 0 }).format(x)
  const fmtDay = (d) => (d ? new Intl.DateTimeFormat(t.locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z')) : '')
  const fmtDayLong = (d) => (d ? new Intl.DateTimeFormat(t.locale, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z')) : '')
  const clock = (h, m = 0) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  const persona = (key) => t.personas[key] || t.personas.builder
  const titleText = () => (S.mode === 'everyone' ? fill(t.title, { year: S.year }) : fill(t.titleFor, { who: S.who, year: S.year }))

  /** Overprinted text. `count` makes the number tick up when its slide opens. */
  const print = (text, cls = '', count) =>
    `<span class="print big ${cls}" data-text="${esc(text)}"${count != null ? ` data-count="${count}"` : ''}>${esc(text)}</span>`

  // ---------- charts (SVG strings) ----------

  const BLUE = '#2a46e8'
  const PINK = '#ff3d9a'
  const FAINT = '#c3c9d8'

  function calendarSvg() {
    const start = Date.UTC(S.year, 0, 1)
    const first = new Date(start).getUTCDay()
    const days = S.totals.daysInYear
    const weeks = Math.ceil((days + first) / 7)
    const cell = 14
    const left = 30
    const top = 20
    const max = Math.max(1, ...Object.values(S.daily))
    let dots = ''
    let months = ''
    let lastMonth = -1
    for (let i = 0; i < days; i++) {
      const date = new Date(start + i * 86400000)
      const day = date.toISOString().slice(0, 10)
      const col = Math.floor((i + first) / 7)
      const row = (i + first) % 7
      const cx = left + col * cell + cell / 2
      const cy = top + row * cell + cell / 2
      const n = S.daily[day] || 0
      if (date.getUTCMonth() !== lastMonth) {
        lastMonth = date.getUTCMonth()
        if (col < weeks - 2) months += `<text class="axis" x="${left + col * cell}" y="12">${esc(t.months[lastMonth])}</text>`
      }
      if (!n) {
        dots += `<circle cx="${cx}" cy="${cy}" r="1.6" fill="${FAINT}"/>`
        continue
      }
      const r = 2.3 + 4.4 * Math.sqrt(n / max)
      const color = n === max ? PINK : BLUE
      dots += `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(2)}" fill="${color}"><title>${esc(fmtDay(day))}: ${n}</title></circle>`
    }
    const labels = [1, 3, 5].map((d) => `<text class="axis" x="0" y="${top + d * cell + cell / 2 + 4}">${esc(t.weekdaysShort[d])}</text>`).join('')
    const w = left + weeks * cell
    const h = top + 7 * cell
    return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(t.calendarLead)}">${months}${labels}${dots}</svg>`
  }

  function clockSvg() {
    const max = Math.max(1, ...S.byHour)
    const c = 150
    const inner = 54
    const len = 82
    let bars = ''
    for (let h = 0; h < 24; h++) {
      const a = (h / 24) * Math.PI * 2 - Math.PI / 2
      const l = 3 + (S.byHour[h] / max) * len
      const x1 = c + Math.cos(a) * inner
      const y1 = c + Math.sin(a) * inner
      const x2 = c + Math.cos(a) * (inner + l)
      const y2 = c + Math.sin(a) * (inner + l)
      const color = h === S.peakHour ? PINK : S.byHour[h] ? BLUE : FAINT
      bars += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="9"><title>${clock(h)}: ${S.byHour[h]}</title></line>`
    }
    const marks = [0, 6, 12, 18]
      .map((h) => {
        const a = (h / 24) * Math.PI * 2 - Math.PI / 2
        const r = inner - 16
        return `<text class="axis" text-anchor="middle" x="${(c + Math.cos(a) * r).toFixed(1)}" y="${(c + Math.sin(a) * r + 4).toFixed(1)}">${h}</text>`
      })
      .join('')
    return `<svg viewBox="0 0 300 300" role="img" aria-label="${esc(t.ovHours)}" style="max-width:300px">${bars}${marks}</svg>`
  }

  /** Vertical bars with labels underneath. */
  function barsSvg(values, labels, { highlight = values.indexOf(Math.max(...values)), height = 140, label = '', bw = 34 } = {}) {
    const max = Math.max(1, ...values)
    const gap = 6
    const w = values.length * (bw + gap) - gap
    let out = ''
    values.forEach((v, i) => {
      const h = Math.max(v ? 3 : 1, (v / max) * height)
      const x = i * (bw + gap)
      out += `<rect x="${x}" y="${height - h}" width="${bw}" height="${h}" fill="${i === highlight && v ? PINK : v ? BLUE : FAINT}"><title>${esc(labels[i])}: ${v}</title></rect>`
      out += `<text class="axis" text-anchor="middle" x="${x + bw / 2}" y="${height + 18}">${esc(labels[i])}</text>`
    })
    return `<svg viewBox="0 -4 ${w} ${height + 26}" role="img" aria-label="${esc(label)}">${out}</svg>`
  }

  /** Horizontal bar list: [{ name, value, note }] */
  function rows(items) {
    const max = Math.max(1, ...items.map((i) => i.value))
    return `<ul class="rows">${items
      .map(
        (i) =>
          `<li><span class="name" title="${esc(i.name)}">${esc(i.name)}</span><span class="bar"><i style="width:${((i.value / max) * 100).toFixed(1)}%"></i></span><span class="n">${esc(i.note ?? nf(i.value))}</span></li>`,
      )
      .join('')}</ul>`
  }

  function typeRows() {
    return rows(
      Object.entries(S.messages.types)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([k, v]) => ({ name: t.msgTypes[k] || k, value: v, note: pct(v / S.totals.commits) })),
    )
  }

  function langRows(limit = 6) {
    return rows(S.languages.slice(0, limit).map((l) => ({ name: l.name, value: l.lines, note: pct(l.share) })))
  }

  /** Keep the end of a path, which is the part people recognise. */
  const shortPath = (p) => {
    const parts = p.split('/')
    return parts.length > 2 ? '…/' + parts.slice(-2).join('/') : p
  }

  // Local session logs, in the order src/ai.js reads them.
  const AI_LOGS = [['claude', 'Claude Code'], ['codex', 'Codex'], ['gemini', 'Gemini CLI'], ['qwen', 'Qwen Code'], ['opencode', 'OpenCode'], ['aider', 'Aider']]
  const aiLogs = () => AI_LOGS.filter(([key]) => S.ai[key])
  const hasAi = () => S.ai.coAuthored > 0 || aiLogs().length > 0

  function aiCards(withCommits = true) {
    const cards = []
    if (withCommits && S.ai.coAuthored) {
      const tools = Object.entries(S.ai.byTool).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${nf(v)}`).join(', ')
      cards.push(`<div><h3>${esc(t.tAiCommits)}</h3><div class="v">${nf(S.ai.coAuthored)}</div><p>${esc(tools)}</p></div>`)
    }
    for (const [key, name] of aiLogs()) {
      const a = S.ai[key]
      if (!a) continue
      const bits = [fill(t.aiPrompts, { n: nf(a.prompts) }), fill(t.aiTokens, { n: compact(a.tokens.total) }), fill(t.aiDays, { n: nf(a.activeDays) })]
      if (a.topModel) bits.push(fill(t.aiModel, { model: a.topModel }))
      cards.push(`<div><h3>${esc(name)}</h3><div class="v">${esc(fill(t.aiSessions, { n: nf(a.sessions) }))}</div><p>${esc(bits.join(t.listSep))}</p></div>`)
    }
    return `<div class="ai-grid">${cards.join('')}</div>`
  }

  function peakDetail() {
    if (lang==='zh') return t['chrono_' + S.chronotype]
    const n = nf(S.byHour[S.peakHour])
    return fill(t.clockLine, { n, start:clock(S.peakHour), end:clock(S.peakHour,59) })
  }

  // ---------- slides ----------

  function buildSlides() {
    const T = S.totals
    const list = []

    list.push(() => `
      ${print(titleText(), 'word')}
      <p class="after">${esc(R.demo ? t.demoIntro : t.intro)}</p>`)

    list.push(() => `
      <p class="lead">${esc(S.mode === 'everyone' ? t.commitsLeadTeam : t.commitsLead)}</p>
      <div>${print(nf(T.commits), '', T.commits)}${lang==='en'?' ':''}<span class="unit">${esc(fill(t.commitsUnit, { n: T.commits }))}</span></div>
      <p class="after">${esc(fill(T.repos > 1 ? t.commitsAcross : t.commitsAcrossOne, { repos: nf(T.repos), days: nf(T.activeDays), total: nf(T.daysElapsed || T.daysInYear) }))}</p>`)

    const total = T.additions + T.deletions
    if (R.demo) list.push(() => {
      const quip = T.deletions > T.additions ? t.linesCleaner : fill(t.linesGrower, { ratio: (T.additions / Math.max(1, T.deletions)).toFixed(1) })
      const share = total ? (T.additions / total) * 100 : 50
      return `
      <p class="lead">${esc(t.linesLead)}</p>
      <div>${print(nf(total), '', total)}${lang==='en'?' ':''}<span class="unit">${esc(t.linesUnit)}</span></div>
      <div class="chart"><svg viewBox="0 0 1000 26" preserveAspectRatio="none" style="height:26px" aria-hidden="true">
        <rect x="0" y="0" width="${share * 10}" height="26" fill="${BLUE}"/><rect x="${share * 10}" y="0" width="${1000 - share * 10}" height="26" fill="${PINK}"/></svg>
        <div class="split" style="justify-content:space-between;margin-top:.5rem"><span>+${nf(T.additions)} ${esc(t.linesAdded)}</span><span>−${nf(T.deletions)} ${esc(t.linesDeleted)}</span></div>
      </div>
      <p class="after">${esc(quip)} ${esc(fill(t.linesFiles, { files: nf(T.files) }))}</p>`
    })

    list.push(() => `
      <p class="lead">${esc(t.calendarLead)}</p>
      <div class="chart">${calendarSvg()}</div>
      <p class="after">${esc(fill(t.calendarBusiest, { date: fmtDayLong(S.busiestDay.day), n: nf(S.busiestDay.commits) }))}</p>`)

    const range = lang !== 'zh' && S.streak.days===1 ? fmtDay(S.streak.start) : fill(t.streakRange, { start: fmtDay(S.streak.start), end: fmtDay(S.streak.end) })
    let gap = S.longestBreak.days ? fill(t.breakLine, { n: nf(S.longestBreak.days), start: fmtDay(S.longestBreak.start), end: fmtDay(S.longestBreak.end) }) : t.noBreak
    if (lang!=='zh' && T.activeDays===1) gap=''
    if (lang!=='zh' && S.longestBreak.days===1) gap=lang==='ko' ? '가장 긴 공백은 하루였어요.' : 'Your longest break was just one day.'
    list.push(() => `
      <p class="lead">${esc(t.streakLead)}</p>
      <div>${print(nf(S.streak.days), '', S.streak.days)}${lang==='en'?' ':''}<span class="unit">${esc(fill(t.streakUnit, { n: S.streak.days }))}</span></div>
      <p class="after">${esc(range)}</p>
      ${gap ? `<p class="after">${esc(gap)}</p>` : ''}`)

    list.push(() => {
      const ln = S.latestNight
      return `
      <div class="split" style="align-items:center">
        <div>
          <p class="lead">${esc(t.clockLead)}</p>
          ${print(clock(S.peakHour), 'medium')}
          <p class="after">${esc(peakDetail())}</p>
          ${ln ? `<p class="after">${esc(fill(t.latestNight, { time: clock(ln.hour, ln.minute), date: fmtDay(ln.day) }))}<br><span class="quote">${esc(ln.subject)}</span></p>` : ''}
        </div>
        <div class="chart" style="flex:0 1 300px;margin-top:0">${clockSvg()}</div>
      </div>`
    })

    list.push(() => `
      <p class="lead">${esc(t.weekLead)}</p>
      ${print(t.weekdays[S.busiestWeekday], 'medium')}
      <div class="chart" style="max-width:28rem">${barsSvg(S.byWeekday, t.weekdaysShort, { label: t.ovWeek })}</div>
      <p class="after">${esc(fill(t.weekendLine, { share: pct(S.weekendShare) }))}</p>`)

    if (S.languages.length) {
      list.push(() => `
        <p class="lead">${esc(t.langLead)}</p>
        ${print(S.languages[0].name, 'medium')}
        <p class="after">${esc(fill(t.langLine, { share: pct(S.languages[0].share), n: nf(T.languages) }))}</p>
        <div class="chart" style="max-width:40rem">${langRows(6)}</div>`)
    }

    if (S.repos.length) {
      const top = S.repos[0]
      const file = S.topFiles[0]
      list.push(() => `
        <p class="lead">${esc(t.repoLead)}</p>
        ${print(top.name, 'word')}
        <p class="after">${esc(fill(t.repoLine, { n: nf(top.commits), share: pct(top.commits / T.commits) }))}</p>
        ${file && file.commits > 1 ? `<p class="after">${esc(fill(t.fileLine, { file: file.path.split('/').pop(), n: nf(file.commits) }))}</p>` : ''}
        ${S.repos.length > 1 ? `<div class="chart" style="max-width:40rem">${rows(S.repos.slice(0, 5).map((r) => ({ name: r.name, value: r.commits })))}</div>` : ''}`)
    }

    list.push(() => `
      <p class="lead">${esc(t.msgLead)}</p>
      <div class="chart" style="max-width:40rem;margin-top:0">${typeRows()}</div>
      <p class="after">${esc(fill(t.msgAvg, { n: nf(S.messages.avgLength) }))}</p>
      ${S.messages.shortest ? `<p class="after">${esc(t.msgShortest)} <span class="quote">${esc(S.messages.shortest.subject)}</span></p>` : ''}`)

    if (hasAi()) {
      list.push(() => {
        const headline = S.ai.coAuthored
          ? `<div>${print(nf(S.ai.coAuthored), '', S.ai.coAuthored)}${lang==='en'?' ':''}<span class="unit">${esc(fill(t.aiUnit, { n: S.ai.coAuthored }))}</span></div><p class="after">${esc(fill(t.aiShare, { share: pct(S.ai.coAuthoredShare) }))} ${esc(Object.entries(S.ai.byTool).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${nf(v)}`).join(t.listSep))}</p>`
          : `<p class="after">${esc(t.aiNone)}</p>`
        return `
        <p class="lead">${esc(t.aiLead)}</p>
        ${headline}
        ${aiLogs().length ? `<div class="chart">${aiCards(!S.ai.coAuthored)}</div>` : ''}`
      })
    }

    list.push(() => {
      const [name, desc] = persona(S.persona.primary)
      const others = S.persona.badges.filter((b) => b !== S.persona.primary)
      return `
      <p class="lead">${esc(t.personaLead)}</p>
      <div><span class="sticker">${esc(name)}</span></div>
      <p class="after" style="margin-top:2rem">${esc(desc)}</p>
      ${others.length ? `<p class="after">${esc(t.badgesLead)}</p><ul class="badges">${others.map((b) => `<li>${esc(persona(b)[0])}</li>`).join('')}</ul>` : ''}`
    })

    list.push(() => `
      <div class="poster-wrap">
        <canvas width="1080" height="1350" aria-label="${esc(t.posterLead)}" role="img"></canvas>
        <div>
          <p class="lead">${esc(t.posterLead)}</p>
          <div class="actions">
            <button type="button" class="nav-btn primary" data-action="download">${esc(t.download)}</button>
            <button type="button" class="nav-btn" data-action="copy">${esc(t.copy)}</button>
          </div>
          ${videoButton()}
          <div class="actions">
            <button type="button" class="link" data-action="replay">${esc(t.replay)}</button>
          </div>
        </div>
      </div>`)

    return list
  }

  // ---------- story control ----------

  let slides = []
  let current = 0

  function renderStory() {
    story.setAttribute('aria-roledescription',lang==='ko'?'슬라이드 모음':'carousel')
    slides = buildSlides()
    slidesEl.innerHTML = slides.map((fn, i) => `<article class="slide" aria-roledescription="${lang==='ko'?'슬라이드':'slide'}"  aria-label="${i + 1} / ${slides.length}"><div class="slide-inner">${fn()}</div></article>`).join('')
    ticksEl.innerHTML = slides.map(() => '<li></li>').join('')
    story.querySelector('.langs').innerHTML = langButtons()
    story.querySelector('.story-tools [data-action="skip"]').textContent = t.skip
    story.querySelector('[data-action="prev"]').textContent = t.prev
    story.querySelector('.hint').textContent = t.tapHint
    show(Math.min(current, slides.length - 1), true)
  }

  function show(i, instant) {
    current = Math.max(0, Math.min(slides.length - 1, i))
    const all = slidesEl.children
    for (let k = 0; k < all.length; k++) all[k].classList.toggle('active', k === current)
    ;[...ticksEl.children].forEach((li, k) => {
      li.className = k < current ? 'done' : k === current ? 'now' : ''
    })
    story.querySelector('[data-action="prev"]').disabled = current === 0
    const next = story.querySelector('[data-action="next"]')
    next.textContent = current === slides.length - 1 ? t.seeAll : t.next
    const slide = all[current]
    slide.scrollTop = 0
    if (!instant) countUp(slide)
    const canvas = slide.querySelector('canvas')
    if (canvas) drawPoster(canvas)
  }

  function countUp(slide) {
    if (reduced) return
    slide.querySelectorAll('[data-count]').forEach((node) => {
      const target = Number(node.dataset.count)
      if (!target) return
      const t0 = performance.now()
      const dur = 900
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur)
        const v = Math.round(target * (1 - Math.pow(1 - p, 3)))
        const s = nf(v)
        node.textContent = s
        node.dataset.text = s
        if (p < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    })
  }

  function openStory(at = 0) {
    overview.hidden = true
    story.hidden = false
    document.body.style.overflow = 'hidden'
    current = at
    renderStory()
    show(at)
    story.querySelector('[data-action="next"]').focus({ preventScroll: true })
    if (location.hash === '#overview') history.replaceState(null, '', location.pathname + location.search)
  }

  function openOverview() {
    story.hidden = true
    document.body.style.overflow = ''
    renderOverview()
    overview.hidden = false
    window.scrollTo(0, 0)
    history.replaceState(null, '', '#overview')
    overview.querySelector('h1').focus({ preventScroll: true })
  }

  /** One link per other language, each written in its own language. */
  function langButtons() {
    return LANGS.filter((l) => l !== lang)
      .map((l) => `<button type="button" class="link" data-action="lang" data-lang="${l}" lang="${R.strings[l].locale}">${esc(R.strings[l].langName)}</button>`)
      .join('')
  }

  function switchLang(next) {
    try { sessionStorage.setItem('rewindLang',next) } catch {}
    lang = next
    document.querySelector(".home").textContent=R.strings[next].home
    t = R.strings[lang]
    document.documentElement.lang = t.locale
    document.title = titleText()
    if (!story.hidden) renderStory()
    if (!overview.hidden) renderOverview()
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]')
    if (btn) {
      const a = btn.dataset.action
      if (a === 'next') current === slides.length - 1 ? openOverview() : show(current + 1)
      else if (a === 'prev') show(current - 1)
      else if (a === 'skip') openOverview()
      else if (a === 'replay') openStory(0)
      else if (a === 'lang') switchLang(btn.dataset.lang)
      else if (a === 'download') download()
      else if (a === 'copy') copy(btn)
      else if (a === 'video') openVideo()
      return
    }
    // Tap anywhere on a slide: left third goes back, the rest goes forward.
    if (!story.hidden && e.target.closest('.slides') && !e.target.closest('a, button, canvas, .rows, svg') && !window.getSelection().toString()) {
      const x = e.clientX / window.innerWidth
      if (x < 0.33) show(current - 1)
      else if (current < slides.length - 1) show(current + 1)
    }
  })

  document.addEventListener('keydown', (e) => {
    if (story.hidden || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
    if (e.target.closest && e.target.closest('button') && (e.key === 'Enter' || e.key === ' ')) return
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
      e.preventDefault()
      current === slides.length - 1 ? openOverview() : show(current + 1)
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault()
      show(current - 1)
    } else if (e.key === 'Escape') {
      openOverview()
    } else if (e.key === 'Home') {
      show(0)
    } else if (e.key === 'End') {
      show(slides.length - 1)
    }
  })

  // ---------- overview ----------

  function renderOverview() {
    const T = S.totals
    const stat = (v, k) => `<div class="stat"><span class="v">${esc(v)}</span><span class="k">${esc(k)}</span></div>`
    const moment = (k, c, extra = '') =>
      c ? `<li><span class="k">${esc(k)}</span><span class="s">${esc(c.subject)}</span> <span class="m">${esc(fmtDay(c.day))} ${esc(clock(c.hour, c.minute))}, ${esc(c.repo)}${extra}</span></li>` : ''
    const [pname, pdesc] = persona(S.persona.primary)

    overview.innerHTML = `
      <header class="ov-head">
        <div>
          <p class="lead" style="margin:0 0 .5rem">${esc(titleText())}</p>
          <h1 tabindex="-1">${print(t.overviewTitle, 'ov-title')}</h1>
        </div>
        <div class="tools"><a class="link" href="./">${t.home}</a>
          <span class="langs">${langButtons()}</span>
          ${videoButton('nav-btn')}
          <button type="button" class="nav-btn primary" data-action="replay">${esc(t.replay)}</button>
        </div>
      </header>

      <div class="strip">
        ${stat(nf(T.commits), t.ovCommits)}
        ${stat(R.demo ? nf(T.additions + T.deletions) : "—", t.ovLines)}
        ${stat(nf(T.activeDays), t.ovActive)}
        ${stat(`${nf(S.streak.days)}${lang==='ko'?'':' '}${fill(t.daysUnit, { n: S.streak.days })}`, t.ovStreak)}
        ${stat(nf(T.repos), t.ovRepos)}
        ${stat(R.demo ? nf(T.files) : "—", t.ovFiles)}
      </div>

      <div class="grid">
        <section class="block wide"><h2>${esc(t.calendarLead)}</h2>${calendarSvg()}
          <p class="after">${esc(fill(t.calendarBusiest, { date: fmtDayLong(S.busiestDay.day), n: nf(S.busiestDay.commits) }))}</p></section>

        <section class="block third"><h2>${esc(t.ovHours)}</h2>${clockSvg()}<p>${esc(peakDetail())}</p></section>
        <section class="block third"><h2>${esc(t.ovWeek)}</h2>${barsSvg(S.byWeekday, t.weekdaysShort, { label: t.ovWeek })}
          <p>${esc(fill(t.weekendLine, { share: pct(S.weekendShare) }))}</p></section>
        <section class="block third"><h2>${esc(t.tPersona)}</h2><span class="sticker" style="font-size:2.6rem">${esc(pname)}</span><p style="margin-top:1.25rem">${esc(pdesc)}</p>
          ${S.persona.badges.length > 1 ? `<ul class="badges">${S.persona.badges.filter((b) => b !== S.persona.primary).map((b) => `<li>${esc(persona(b)[0])}</li>`).join('')}</ul>` : ''}</section>

        <section class="block wide"><h2>${esc(t.ovMonths)}</h2>${barsSvg(S.byMonth, t.months, { label: t.ovMonths, height: 150, bw: 88 })}</section>

        ${S.languages.length ? `<section class="block"><h2>${esc(t.ovLangs)}</h2>${langRows(8)}</section>` : ''}
        ${S.repos.length ? `<section class="block"><h2>${esc(t.ovRepoList)}</h2>${rows(S.repos.map((r) => ({ name: r.name, value: r.commits })))}</section>` : ''}

        <section class="block"><h2>${esc(t.ovMessages)}</h2>${typeRows()}
          <p class="after">${esc(fill(t.msgAvg, { n: nf(S.messages.avgLength) }))}</p>
          ${S.messages.topWords.length ? `<p class="after">${esc(t.msgWords)}</p><ul class="words">${S.messages.topWords
            .map(([w, n], i) => `<li style="font-size:${(1.9 - i * 0.07).toFixed(2)}rem" title="${n}">${esc(w)}</li>`)
            .join('')}</ul>` : ''}
        </section>
        ${S.topFiles.length ? `<section class="block"><h2>${esc(t.ovFilesList)}</h2>${rows(S.topFiles.map((f) => ({ name: shortPath(f.path), value: f.commits })))}</section>` : ''}

        <section class="block wide"><h2>${esc(t.ovMoments)}</h2><ul class="moments">
          ${moment(t.ovFirst, S.firstCommit)}
          ${moment(t.ovLatest, S.latestNight)}
          ${R.demo ? moment(t.ovBiggest, S.biggestCommit, S.biggestCommit ? `, ${nf(S.biggestCommit.lines)} ${t.linesShort}` : '') : ''}
          ${moment(t.ovLast, S.lastCommit)}
        </ul></section>

        ${hasAi() ? `<section class="block wide"><h2>${esc(lang==='zh'?t.aiLead:t.ovAi)}</h2>${aiCards()}</section>` : ''}
      </div>
      <p class="foot">${R.demo ? "" : esc(t.intro)+"<br>"}${esc(fill(t.footer, { version: R.version }))}</p>`
  }

  // ---------- poster ----------

  const DISPLAY = '"Avenir Next Condensed", "Bahnschrift Condensed", "Bahnschrift", "Roboto Condensed", "Arial Narrow", "PingFang SC", "Microsoft YaHei", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
  const TEXT = '"Avenir Next", "Segoe UI", "Helvetica Neue", "PingFang SC", "Microsoft YaHei", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
  let grain = null

  function grainLayer(w, h) {
    if (grain) return grain
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    const img = g.createImageData(w, h)
    let seed = 7
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647
      const v = seed / 2147483647
      img.data[i] = 30
      img.data[i + 1] = 40
      img.data[i + 2] = 110
      img.data[i + 3] = v > 0.5 ? (v - 0.5) * 40 : 0
    }
    g.putImageData(img, 0, 0)
    grain = c
    return c
  }

  /** Draw text twice, pink then blue, out of register. */
  function overprint(ctx, text, x, y, offset) {
    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = PINK
    ctx.fillText(text, x + offset, y + offset * 0.7)
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = BLUE
    ctx.fillText(text, x, y)
    ctx.restore()
  }

  function fitFont(ctx, text, weight, family, maxSize, maxWidth) {
    let size = maxSize
    ctx.font = `${weight} ${size}px ${family}`
    while (size > 20 && ctx.measureText(text).width > maxWidth) {
      size -= 4
      ctx.font = `${weight} ${size}px ${family}`
    }
    return size
  }

  function drawPoster(canvas) {
    const ctx = canvas.getContext('2d')
    const W = canvas.width
    const H = canvas.height
    const M = 84
    const T = S.totals
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = '#eceff3'
    ctx.fillRect(0, 0, W, H)
    ctx.textBaseline = 'alphabetic'

    // Header
    ctx.fillStyle = '#5b6492'
    ctx.font = `600 28px ${TEXT}`
    ctx.fillText('code-rewind', M, M + 10)
    ctx.textAlign = 'right'
    ctx.fillText(String(S.year), W - M, M + 10)
    ctx.textAlign = 'left'

    // Title
    ctx.fillStyle = '#1b2a8f'
    fitFont(ctx, titleText(), 700, DISPLAY, 64, W - 2 * M)
    ctx.fillText(titleText(), M, M + 104)

    // Giant commit count
    const big = nf(T.commits)
    const size = fitFont(ctx, big, 800, DISPLAY, 360, W - 2 * M - 20)
    const baseline = M + 120 + size * 0.86
    overprint(ctx, big, M - 6, baseline, size * 0.045)
    ctx.fillStyle = PINK
    ctx.font = `700 52px ${DISPLAY}`
    ctx.fillText(fill(t.posterUnit, { n: T.commits }), M, baseline + 66)

    // Halftone calendar
    const top = baseline + 120
    const start = Date.UTC(S.year, 0, 1)
    const first = new Date(start).getUTCDay()
    const weeks = Math.ceil((T.daysInYear + first) / 7)
    const cell = (W - 2 * M) / weeks
    const max = Math.max(1, ...Object.values(S.daily))
    for (let i = 0; i < T.daysInYear; i++) {
      const day = new Date(start + i * 86400000).toISOString().slice(0, 10)
      const n = S.daily[day] || 0
      const cx = M + Math.floor((i + first) / 7) * cell + cell / 2
      const cy = top + ((i + first) % 7) * cell + cell / 2
      ctx.beginPath()
      ctx.fillStyle = !n ? FAINT : n === max ? PINK : BLUE
      ctx.arc(cx, cy, n ? cell * (0.16 + 0.3 * Math.sqrt(n / max)) : cell * 0.1, 0, Math.PI * 2)
      ctx.fill()
    }

    // Two rows of four numbers
    const statsTop = top + 7 * cell + 92
    const cells = [
      R.demo ? [nf(T.additions + T.deletions), t.ovLines] : [nf(T.repos),t.ovRepos],
      [nf(T.activeDays), t.ovActive],
      [fill(t.posterDays, { n: nf(S.streak.days) }), t.ovStreak],
      [S.languages[0] ? S.languages[0].name : '—', t.tTopLang],
      [clock(S.peakHour), t.tPeak],
      [S.repos[0] ? S.repos[0].name : '—', t.repoLead],
      [fmtDay(S.busiestDay.day) || '—', t.tBusiest],
      S.ai.coAuthored ? [nf(S.ai.coAuthored), t.tAiCommits] : [R.demo ? nf(T.files) : '—', t.ovFiles],
    ]
    const colW = (W - 2 * M) / 4
    cells.forEach(([v, k], i) => {
      const x = M + (i % 4) * colW
      const y = statsTop + Math.floor(i / 4) * 124
      ctx.fillStyle = BLUE
      fitFont(ctx, v, 800, DISPLAY, 60, colW - 22)
      ctx.fillText(v, x, y)
      ctx.fillStyle = '#5b6492'
      fitFont(ctx, k, 500, TEXT, 23, colW - 22)
      ctx.fillText(k, x, y + 36)
    })

    // Persona sticker
    const [pname] = persona(S.persona.primary)
    ctx.save()
    const py = H - M - 150
    ctx.translate(M + 10, py)
    ctx.rotate((-2.5 * Math.PI) / 180)
    const psize = fitFont(ctx, pname, 800, DISPLAY, 76, W - 2 * M - 80)
    const pw = ctx.measureText(pname).width + psize * 0.6
    const ph = psize * 1.28
    ctx.fillStyle = BLUE
    ctx.fillRect(7, 7, pw, ph)
    ctx.fillStyle = PINK
    ctx.fillRect(0, 0, pw, ph)
    ctx.fillStyle = '#eceff3'
    ctx.fillText(pname, psize * 0.3, ph * 0.76)
    ctx.restore()

    ctx.fillStyle = '#1b2a8f'
    ctx.font = `500 26px ${TEXT}`
    ctx.fillText(persona(S.persona.primary)[1], M, H - M - 10)
    ctx.fillStyle = '#5b6492'
    ctx.textAlign = 'right'
    ctx.font = `600 24px ${TEXT}`
    ctx.fillText('npx code-rewind', W - M, H - M + 34)
    ctx.textAlign = 'left'

    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(grainLayer(W, H), 0, 0)
    ctx.globalCompositeOperation = 'source-over'
  }

  function download() {
    const canvas = document.createElement('canvas')
    canvas.width = 1080
    canvas.height = 1350
    drawPoster(canvas)
    canvas.toBlob((blob) => {
      if (!blob) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `code-rewind-${S.year}.png`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    }, 'image/png')
  }

  async function copy(btn) {
    const text = fill(t.shareText, {
      year: S.year,
      commits: nf(S.totals.commits),
      lines: nf(S.totals.additions + S.totals.deletions),
      streak: nf(S.streak.days),
      persona: persona(S.persona.primary)[0],
    })
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    btn.textContent = t.copied
    setTimeout(() => (btn.textContent = t.copy), 1600)
  }

  // ---------- video ----------

  const canRecord = () => typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream && !!window.RewindVideo

  function videoButton(cls = 'link') {
    if (!canRecord()) return ''
    const button = `<button type="button" class="${cls}" data-action="video">${esc(t.videoMake)}</button>`
    return cls === 'link' ? `<div class="actions">${button}</div>` : button
  }

  /** A dialog that plays the reader's own year into a MediaRecorder and offers the file. */
  function openVideo() {
    document.querySelector('dialog.video')?.remove()
    const dlg = document.createElement('dialog')
    dlg.className = 'video'
    dlg.setAttribute('aria-label', t.videoMake)
    dlg.innerHTML = `
      <canvas aria-hidden="true"></canvas>
      <div class="video-side">
        <h2>${esc(t.videoMake)}</h2>
        <p class="video-status" aria-live="polite"></p>
        <div class="video-bar" hidden><span></span></div>
        <div class="actions">
          <button type="button" class="nav-btn primary" data-v="start">${esc(t.videoMake)}</button>
          <button type="button" class="link" data-v="close">${esc(t.close)}</button>
        </div>
      </div>`
    document.body.appendChild(dlg)
    const posterCanvas = document.createElement('canvas')
    posterCanvas.width = 1080
    posterCanvas.height = 1350
    drawPoster(posterCanvas)
    const video = window.RewindVideo(dlg.querySelector('canvas'), { stats: S, strings: { ...t, posterSub: '' }, poster: posterCanvas, title: titleText(), personal: true })
    video.render(1.6)
    const status = dlg.querySelector('.video-status')
    const bar = dlg.querySelector('.video-bar')
    const actions = dlg.querySelector('.actions')
    const type = video.mimeType()
    status.textContent = type ? fill(t.videoHint, { s: Math.round(video.DURATION) }) : t.videoUnsupported
    if (!type) actions.querySelector('[data-v="start"]').remove()
    let url = ''
    let closed = false
    const close = () => {
      closed = true
      if (url) URL.revokeObjectURL(url)
      dlg.close()
      dlg.remove()
    }
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault()
      close()
    })
    dlg.addEventListener('click', async (e) => {
      if (e.target === dlg) return close()
      const b = e.target.closest('[data-v]')
      if (!b) return
      if (b.dataset.v === 'close') return close()
      if (b.dataset.v !== 'start') return
      actions.querySelectorAll('[data-v="start"], a').forEach((x) => x.remove())
      bar.hidden = false
      const fillBar = bar.querySelector('span')
      let blob
      try {
        blob = await video.record({
          onProgress: (p) => {
            status.textContent = fill(t.videoRecording, { p: Math.round(p * 100) })
            fillBar.style.width = `${p * 100}%`
          },
        })
      } catch {
        status.textContent = t.videoUnsupported
        return
      }
      if (closed) return
      bar.hidden = true
      if (url) URL.revokeObjectURL(url)
      url = URL.createObjectURL(blob)
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm'
      status.textContent = fill(t.videoHint, { s: Math.round(video.DURATION) })
      actions.insertAdjacentHTML('afterbegin', `<a class="nav-btn primary" href="${url}" download="code-rewind-${S.year}.${ext}">${esc(t.videoDownload)}</a><button type="button" class="nav-btn" data-v="start">${esc(t.videoAgain)}</button>`)
      actions.querySelector('a').focus()
    })
    dlg.showModal()
  }

  // ---------- start ----------

  // #overview, #poster and #slide-N open the report at that point (handy for sharing and screenshots).
  document.title = titleText()
  const hash = location.hash
  if (hash === '#overview') openOverview()
  else if (hash === '#poster') openStory(buildSlides().length - 1)
  else if (/^#slide-\d+$/.test(hash)) openStory(Number(hash.slice(7)) - 1)
  else openStory(0)
})()
