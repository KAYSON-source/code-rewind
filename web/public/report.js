import { activityWindow, series, terrain, drawSignal, sweep, motion } from './signal.js'
import { raiseCalendar, spinOrbit, strands } from './depth.js'
import {createVideo} from './video.js'

export function mountReport(R, onHome) {
  const S=R.stats
  const days = series(S)
  const model = terrain(activityWindow(days))
  const zoomed = model.data.length !== days.length
  const axis = () => [fmtDay(model.data[0].day), fmtDay(model.data.at(-1).day)]
  const controls=new AbortController()
  const {signal}=controls
  const listen=(target,event,fn,opts={})=>target.addEventListener(event,fn,{...opts,signal})
  let lang=R.lang
  let t=R.strings[lang]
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

  /** Display text. `count` makes the number tick up when its slide opens. */
  const print = (text, cls = '', count) =>
    `<span class="print big ${cls}" data-text="${esc(text)}"${count != null ? ` data-count="${count}" style="--digits:${text.length}"` : ''}>${esc(text)}</span>`

  // ---------- charts (SVG strings) ----------

  const ORANGE = '#ff6821'
  const PEACH = '#ffc798'
  const FAINT = '#424242'

  function calendarSvg() {
    return `<div class="annual">${calendarPart(false)}</div><div class="halves">${calendarPart(true,0)}${calendarPart(true,6)}</div>`
  }

  function calendarPart(half,month=0) {
    const start = Date.UTC(S.year, month, 1)
    const first = new Date(start).getUTCDay()
    const days = half ? (Date.UTC(S.year,month+6,1)-start)/86400000 : S.totals.daysInYear
    const weeks = Math.ceil((days + first) / 7)
    const cell = 14
    const left = 34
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
      const color = n === max ? PEACH : ORANGE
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
      const color = h === S.peakHour ? PEACH : S.byHour[h] ? ORANGE : FAINT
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
      out += `<rect x="${x}" y="${height - h}" width="${bw}" height="${h}" fill="${i === highlight && v ? PEACH : v ? ORANGE : FAINT}"><title>${esc(labels[i])}: ${v}</title></rect>`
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

    const activity = {en:'Daily commits', ko:'일별 커밋 수', zh:'每日提交次数'}[lang]
    const dates = () => `<div class="dates"><span>${axis()[0]}</span><span>${axis()[1]}</span></div>`
    // Daily volume and the longest streak share a single time scale.
    function track(streak) {
      const max = Math.max(...model.data.map(d => d.n))
      const step = 1000 / model.data.length
      const bars = model.data.map(({day,n}, i) => {
        const lit = streak ? day >= S.streak.start && day <= S.streak.end : n > 0
        const h = streak ? (lit ? 78 : n ? 26 : 5) : 4 + 122 * n / max
        const y = streak ? 65 - h / 2 : 128 - h
        return `<path d="M${(i+.5)*step} ${y}v${h}" stroke="${lit ? ORANGE : n ? '#aaa' : FAINT}"/>`
      }).join('')
      return `<div class="track"><svg viewBox="0 0 1000 130" preserveAspectRatio="none" stroke-width="${Math.min(step*.58,9)}" role="img" aria-label="${esc(streak ? t.streakLead : activity)}">${bars}</svg>${dates()}</div>`
    }
    list.push(() => `
      <p class="lead handle">@${esc(S.who)}</p>
      ${print(fill(t.title,{year:S.year}), 'word')}
      <div class="personal"><canvas aria-label="${esc(activity)}" role="img"></canvas><output></output><input aria-label="${esc(activity)}" type="range" min="0" max="${model.data.length-1}" value="${model.peak}"></div>${zoomed ? dates() : ''}
      <p class="after">${esc(R.demo ? t.demoIntro : t.intro)}</p>`)

    list.push(() => `
      <p class="lead">${esc(S.mode === 'everyone' ? t.commitsLeadTeam : t.commitsLead)}</p>
      <div>${print(nf(T.commits), '', T.commits)}${lang==='en'?' ':''}<span class="unit">${esc(fill(t.commitsUnit, { n: T.commits }))}</span></div>
      <p class="after">${esc(fill(T.repos > 1 ? t.commitsAcross : t.commitsAcrossOne, { repos: nf(T.repos), days: nf(T.activeDays), total: nf(T.daysElapsed || T.daysInYear) }))}</p>
      ${track(false)}`)

    const total = T.additions + T.deletions
    if (R.demo) list.push(() => {
      const quip = T.deletions > T.additions ? t.linesCleaner : fill(t.linesGrower, { ratio: (T.additions / Math.max(1, T.deletions)).toFixed(1) })
      const share = total ? (T.additions / total) * 100 : 50
      return `
      <p class="lead">${esc(t.linesLead)}</p>
      <div>${print(nf(total), '', total)}${lang==='en'?' ':''}<span class="unit">${esc(t.linesUnit)}</span></div>
      <div class="chart"><svg viewBox="0 0 1000 26" preserveAspectRatio="none" style="height:26px" aria-hidden="true">
        <rect x="0" y="0" width="${share * 10}" height="26" fill="${ORANGE}"/><rect x="${share * 10}" y="0" width="${1000 - share * 10}" height="26" fill="${PEACH}"/></svg>
        <div class="split" style="justify-content:space-between;margin-top:.5rem"><span>+${nf(T.additions)} ${esc(t.linesAdded)}</span><span>−${nf(T.deletions)} ${esc(t.linesDeleted)}</span></div>
      </div>
      <p class="after">${esc(quip)} ${esc(fill(t.linesFiles, { files: nf(T.files) }))}</p>`
    })

    list.push(() => `
      <p class="lead">${esc(t.calendarLead)}</p>
      <div class="chart calendar-chart">${calendarSvg()}</div>
      <p class="after">${esc(fill(t.calendarBusiest, { date: fmtDayLong(S.busiestDay.day), n: nf(S.busiestDay.commits) }))}</p>`)

    const range = lang !== 'zh' && S.streak.days===1 ? fmtDay(S.streak.start) : fill(t.streakRange, { start: fmtDay(S.streak.start), end: fmtDay(S.streak.end) })
    let gap = S.longestBreak.days ? fill(t.breakLine, { n: nf(S.longestBreak.days), start: fmtDay(S.longestBreak.start), end: fmtDay(S.longestBreak.end) }) : t.noBreak
    if (lang!=='zh' && T.activeDays===1) gap=''
    if (lang!=='zh' && S.longestBreak.days===1) gap=lang==='ko' ? '가장 긴 공백은 하루였어요.' : 'Your longest break was just one day.'
    list.push(() => `
      <p class="lead">${esc(t.streakLead)}</p>
      <div>${print(nf(S.streak.days), '', S.streak.days)}${lang==='en'?' ':''}<span class="unit">${esc(fill(t.streakUnit, { n: S.streak.days }))}</span></div>
      <p class="after">${esc(range)}</p>
      ${track(true)}
      ${gap ? `<p class="after">${esc(gap)}</p>` : ''}`)

    list.push(() => {
      const ln = S.latestNight
      return `
      <div class="split clock-layout">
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
      <canvas class="orbit" aria-hidden="true"></canvas>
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

  let orbitLines
  let stopScene
  function clearScene(keepFlight = false) {
    stopScene?.()
    stopScene = null
    if (!keepFlight) document.querySelector('.flight')?.remove()
  }
  signal.addEventListener('abort', () => clearScene(), {once:true})
  let slides = []
  let current = 0

  function renderStory() {
    story.setAttribute('aria-roledescription',lang==='ko'?'슬라이드 모음':'carousel')
    slides = buildSlides()
    slidesEl.innerHTML = slides.map((fn, i) => `<article class="slide" aria-roledescription="${lang==='ko'?'슬라이드':'slide'}"  aria-label="${i + 1} / ${slides.length}"><div class="slide-inner">${fn()}</div></article>`).join('')
    ticksEl.innerHTML = slides.map(() => '<li></li>').join('')

    story.querySelector('[data-action="skip"]').textContent = t.skip
    story.querySelector('[data-action="prev"]').textContent = t.prev
    story.querySelector('.hint').textContent = t.tapHint
    show(Math.min(current, slides.length - 1), true)
  }

  function show(i, instant) {
    const old=current
    current=Math.max(0,Math.min(slides.length-1,i))
    if (!instant && current===old) return
    clearScene(instant)
    const direction=current>=old?1:-1
    const all=slidesEl.children
    const slide=all[current]
    for (const el of all) {
      el.getAnimations().forEach(a=>a.cancel())
      el.querySelector('.poster-wrap canvas')?.getAnimations().forEach(a=>a.cancel())
      el.classList.toggle('active',el===slide)
      el.inert=el!==slide
    }
    const fmt=n=>String(n).padStart(2,'0')
    document.getElementById('counter').textContent=fmt(current+1)+' / '+fmt(slides.length)
    ;[...ticksEl.children].forEach((li,k)=>{
      li.className=k<current?'done':k===current?'now':''
      li.innerHTML=`<button data-action="jump" data-index="${k}" aria-label="${k+1} / ${slides.length}" ${k===current?'aria-current="step"':''}></button>`
    })
    story.querySelector('[data-action="prev"]').disabled=current===0
    story.querySelector('[data-action="next"]').textContent=current===slides.length-1?t.seeAll:t.next
    slide.scrollTop=0
    paintSlide(slide,direction)
    if(instant||motion.matches)return
    const chart = slide.querySelector('.calendar-chart')
    const poster = slide.querySelector('.poster-wrap canvas')
    const orbit = slide.querySelector('.orbit')
    if (chart || poster || orbit) {
      if (chart) stopScene = raiseCalendar(chart, direction)
      all[old].animate([
        {visibility:'visible',opacity:1,transform:'perspective(1100px) translateZ(0) rotateY(0deg)'},
        {visibility:'visible',opacity:0,transform:`perspective(1100px) translate3d(${-direction*18}%,0,-360px) rotateY(${direction*38}deg)`}
      ],{duration:345,easing:'cubic-bezier(.43,0,.62,1)'})
      slide.animate([{opacity:0},{opacity:1}],{duration:300,delay:245,fill:'backwards'})
      if (poster) {
        poster.animate([
          {transform:`perspective(1050px) translate3d(${direction*42}%,0,-390px) rotateY(${-direction*83}deg) rotateX(14deg)`},
          {transform:`perspective(1050px) translate3d(0,0,20px) rotateY(${direction*6}deg) rotateX(-3deg)`,offset:.73},
          {transform:'perspective(1050px) translate3d(0,0,0) rotateY(0deg) rotateX(0deg)'}
        ], {duration:900,delay:220,easing:'cubic-bezier(.28,.6,.31,1)',fill:'backwards'})
      }
      return
    }
    if(current!==old) {
      sweep(direction<0)
      all[old].animate([
        {visibility:'visible',opacity:1,transform:'none'},
        {visibility:'visible',opacity:0,transform:`translateX(${-direction*10}%) scale(.89)`,filter:'blur(9px)'}
      ],{duration:320,easing:'ease-in'})
    }
    slide.animate([
      {opacity:0,transform:`translateX(${direction*15}%) scale(1.05)`,filter:'blur(10px)'},
      {opacity:1,transform:'none',filter:'blur(0)'}
    ],{duration:520,delay:current!==old?165:0,fill:'backwards',easing:'cubic-bezier(.16,.8,.24,1)'})
    countUp(slide)
  }

  function paintSlide(slide,direction=1){
    const canvas=slide?.querySelector('canvas:not(.pillars)')
    if(!canvas)return
    if(canvas.closest('.poster-wrap'))return drawPoster(canvas)
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    if (canvas.classList.contains('orbit')) {
      stopScene?.()
      orbitLines ??= strands(model.profile, Object.keys(t.personas).indexOf(S.persona.primary)+1)
      stopScene = spinOrbit(canvas, orbitLines, direction)
      return
    }
    const ctx=canvas.getContext('2d')
    canvas.width=w*2;canvas.height=h*2;ctx.scale(2,2)
    const crest=drawSignal(ctx,w,h,model,68)
    const slider=canvas.parentElement.querySelector('input')
    const out=canvas.parentElement.querySelector('output')
    slider.oninput=()=>{
      const i=+slider.value,x=i/(model.data.length-1)
      const {day,n}=model.data[i]
      out.textContent=fmtDay(day)+' · '+nf(n)+' '+fill(t.posterUnit,{n})
      out.style.left=100*x+'%'
      out.style.bottom=(h-crest(x))+'px'
      out.classList.toggle('right',x>.5)
      slider.setAttribute('aria-valuetext',out.textContent)
    }
    slider.onpointermove=e=>{
      if(e.pointerType==='mouse'){
        slider.value=Math.round(e.offsetX/slider.clientWidth*(model.data.length-1))
        slider.oninput()
      }
    }
    slider.oninput()
  }
  const observer=new ResizeObserver(()=>{
    if (story.hidden) return
    const slide = slidesEl.querySelector('.active')
    if (slide?.querySelector('.pillars')) clearScene()
    paintSlide(slide)
  })
  listen(motion,'change',()=>{
    clearScene()
    if (story.hidden) return
    for (const animation of slidesEl.getAnimations({subtree:true})) animation.cancel()
    paintSlide(slidesEl.querySelector('.active'))
  })
  observer.observe(slidesEl)

  function countUp(slide) {
    slide.querySelectorAll('[data-count]').forEach((node) => {
      const target = Number(node.dataset.count)
      if (!target || motion.matches) { node.textContent=nf(target); return }
      const t0 = performance.now()
      const dur = 780
      const step = (now) => {
        if(!slide.classList.contains("active")||signal.aborted)return
        const p = Math.max(0, Math.min(1, (now - t0 - 165) / dur))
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
    countUp(slidesEl.children[current])
    if(!motion.matches)story.animate([{opacity:0,transform:"scale(.93)"},{opacity:1,transform:"none"}],{duration:510,easing:"ease-out"})
    story.querySelector('[data-action="next"]').focus({ preventScroll: true })
    if (location.hash === '#overview') history.replaceState(null, '', location.pathname + location.search)
  }

  function openOverview() {
    clearScene()
    story.hidden = true
    document.body.style.overflow = ''
    renderOverview()
    overview.hidden = false
    sweep()
    if(!motion.matches)overview.animate([{opacity:0,transform:"translateY(60px)"},{opacity:1,transform:"none"}],{duration:540,easing:"cubic-bezier(.18,.8,.2,1)"})
    window.scrollTo(0, 0)
    history.replaceState(null, '', '#overview')
    overview.querySelector('h1').focus({ preventScroll: true })
  }

  function switchLang(next) {
    lang = next
    t = R.strings[lang]
    document.documentElement.lang = t.locale
    document.title = titleText()
    if (!story.hidden) renderStory()
    if (!overview.hidden) renderOverview()
    const surface = story.hidden ? overview : slidesEl
    if (!motion.matches) surface.animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'none'}], {duration:300,easing:'ease-out'})
  }

  listen(document.getElementById('language'),'change',e=>switchLang(e.target.value))
  listen(document.querySelector('.brand'),'click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    e.preventDefault()
    controls.abort()
    observer.disconnect()
    story.hidden=overview.hidden=true
    slidesEl.replaceChildren()
    overview.replaceChildren()
    document.body.style.overflow=''
    history.replaceState(null,'',location.pathname+location.search)
    document.title='Code Rewind'
    window.scrollTo(0,0)
    sweep(true)
    onHome()
  })
  let swipe=null
  listen(slidesEl,'touchstart',e=>{
    swipe=e.touches.length===1&&!e.target.closest('input,button')?e.touches[0]:null
  },{passive:true})
  listen(slidesEl,'touchend',e=>{
    if(!swipe)return
    const dx=e.changedTouches[0].clientX-swipe.clientX
    const dy=e.changedTouches[0].clientY-swipe.clientY
    swipe=null
    if(Math.abs(dx)>52&&Math.abs(dx)>Math.abs(dy)*1.6) show(current-Math.sign(dx))
  },{passive:true})
  listen(document,'click', (e) => {
    const btn = e.target.closest('[data-action]')
    if (btn) {
      const a = btn.dataset.action
      if (a === 'next') current === slides.length - 1 ? openOverview() : show(current + 1)
      else if (a === 'prev') show(current - 1)
      else if (a === 'skip') openOverview()
      else if (a === 'replay') openStory(0)
      else if (a === 'jump') show(+btn.dataset.index)
      else if (a === 'poster') download()
      else if (a === 'download') download()
      else if (a === 'copy') copy(btn)
      else if (a === 'video') openVideo()
      return
    }
    // Tap anywhere on a slide: left third goes back, the rest goes forward.
    if (!story.hidden && e.target.closest('.slides') && !e.target.closest('a, button, canvas, .rows, svg, input, select') && !window.getSelection().toString()) {
      const x = e.clientX / window.innerWidth
      if (x < 0.33) show(current - 1)
      else if (current < slides.length - 1) show(current + 1)
    }
  })

  listen(document,'keydown', (e) => {
    if(e.target.closest('input,select'))return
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
        <div class="tools">
          <button type="button" class="nav-btn" data-action="poster">${esc(t.download)}</button>
          ${videoButton('nav-btn')}
          <button type="button" class="nav-btn primary" data-action="replay">${esc(t.replay)}</button>
        </div>
      </header>

      <div class="strip">
        ${stat(nf(T.commits), t.ovCommits)}
        ${R.demo ? stat(nf(T.additions + T.deletions), t.ovLines) : ''}
        ${stat(nf(T.activeDays), t.ovActive)}
        ${stat(`${nf(S.streak.days)}${lang==='ko'?'':' '}${fill(t.daysUnit, { n: S.streak.days })}`, t.ovStreak)}
        ${stat(nf(T.repos), t.ovRepos)}
        ${R.demo ? stat(nf(T.files), t.ovFiles) : ''}
      </div>

      <div class="grid">
        <section class="block wide"><h2>${esc(t.calendarLead)}</h2>${calendarSvg()}
          <p class="after">${esc(fill(t.calendarBusiest, { date: fmtDayLong(S.busiestDay.day), n: nf(S.busiestDay.commits) }))}</p></section>

        <section class="block third"><h2>${esc(t.ovHours)}</h2>${clockSvg()}<p>${esc(peakDetail())}</p></section>
        <section class="block third"><h2>${esc(t.ovWeek)}</h2>${barsSvg(S.byWeekday, t.weekdaysShort, { label: t.ovWeek })}
          <p>${esc(fill(t.weekendLine, { share: pct(S.weekendShare) }))}</p></section>
        <section class="block third"><h2>${esc(t.tPersona)}</h2><span class="sticker" style="font-size:2.6rem">${esc(pname)}</span><p style="margin-top:1.25rem">${esc(pdesc)}</p>
          ${S.persona.badges.length > 1 ? `<ul class="badges">${S.persona.badges.filter((b) => b !== S.persona.primary).map((b) => `<li>${esc(persona(b)[0])}</li>`).join('')}</ul>` : ''}</section>

        <section class="block wide"><h2>${esc(t.ovMonths)}</h2>${barsSvg(S.byMonth, t.months, { label: t.ovMonths, height: 117, bw: 36 })}</section>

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
      <p class="foot">${esc(R.demo?t.demoIntro:t.intro)+'<br>'}${esc(fill(t.footer, { version: R.version }))}</p>`
  }

  // ---------- poster ----------

  function drawPoster(canvas) {
    const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height
    const T=S.totals
    const white='#fafafa', muted='#aaa', orange='#ff631b'
    const type=(text,x,y,size,color=white,weight=500,width=W-144)=>{
      ctx.font=weight+' '+size+'px "Helvetica Neue",Arial,sans-serif'
      ctx.fillStyle=color
      ctx.fillText(text,x,y,width)
    }
    ctx.fillStyle='#030303';ctx.fillRect(0,0,W,H)
    type('Code Rewind',72,92,35,white,700)
    ctx.textAlign='right';type(String(S.year),W-72,92,35,muted);ctx.textAlign='left'
    type('@'+S.who,72,210,49,orange,600)
    type(nf(T.commits),62,457,262,white,800)
    type(fill(t.posterUnit,{n:T.commits}),74,530,53,muted)
    const terrainCanvas=document.createElement('canvas')
    terrainCanvas.width=W;terrainCanvas.height=330
    drawSignal(terrainCanvas.getContext('2d'),W,330,model,90)
    ctx.drawImage(terrainCanvas,0,555)
    if (zoomed) {
      const [from, to] = axis()
      type(from,72,932,29,muted)
      ctx.textAlign='right'
      type(to,W-72,932,29,muted)
      ctx.textAlign='left'
    } else {
      for(let i=0;i<12;i++) type(String(i+1).padStart(2,'0'),36+i*90,932,22,muted)
    }
    ;[[nf(T.activeDays),t.ovActive],[nf(S.streak.days)+' '+fill(t.daysUnit,{n:S.streak.days}),t.ovStreak],[nf(T.repos),t.ovRepos],[clock(S.peakHour),t.tPeak]].forEach(([v,k],i)=>{
      type(v,72+i*241,1045,58,white,700,220);type(k,72+i*241,1090,28,muted,500,215)
    })
    type(persona(S.persona.primary)[0],72,1226,76,orange,700)
    type(persona(S.persona.primary)[1],72,1290,30)
    if(R.demo||R.partial){
      ctx.textAlign='right'
      type(R.demo?'DEMO':'PARTIAL',W-72,151,24,orange)
      ctx.textAlign='left'
    }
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

  const canRecord = () => typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream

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
    const video = createVideo(dlg.querySelector('canvas'), { stats: S, model, strings: t, poster: posterCanvas })
    video.render(1.6)
    const status = dlg.querySelector('.video-status')
    const bar = dlg.querySelector('.video-bar')
    const actions = dlg.querySelector('.actions')
    const type = video.mimeType()
    status.textContent = type ? fill(t.videoHint, { s: Math.round(video.DURATION) }) : t.videoUnsupported
    if (!type) actions.querySelector('[data-v="start"]').remove()
    let url = ''
    const recording=new AbortController()
    let closed = false
    const close = () => {
      closed = true
      recording.abort()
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
          signal:recording.signal,
          onProgress: (p) => {
            status.textContent = fill(t.videoRecording, { p: Math.round(p * 100) })
            fillBar.style.width = `${p * 100}%`
          },
        })
      } catch {
        bar.hidden = true
        status.textContent = t.videoUnsupported
        return
      }
      if (closed) return
      bar.hidden = true
      if (url) URL.revokeObjectURL(url)
      url = URL.createObjectURL(blob)
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm'
      status.textContent = {en:'Your video is ready.', ko:'영상이 완성됐어요.', zh:'视频已生成。'}[lang]
      actions.insertAdjacentHTML('afterbegin', `<a class="nav-btn primary" href="${url}" download="code-rewind-${S.year}.${ext}">${esc(t.videoDownload)}</a><button type="button" class="nav-btn" data-v="start">${esc(t.videoAgain)}</button>`)
      actions.querySelector('a').focus()
    })
    dlg.showModal()
  }

  // ---------- start ----------

  // #overview, #poster and #slide-N open the report at that point (handy for sharing and screenshots).
  document.title = titleText()
  const hash = location.hash
  try {
  if (hash === '#overview') openOverview()
  else if (hash === '#poster') openStory(buildSlides().length - 1)
  else if (/^#slide-\d+$/.test(hash)) openStory(Number(hash.slice(7)) - 1)
  else openStory(0)
  } catch(err) {
    controls.abort()
    observer.disconnect()
    story.hidden=overview.hidden=true
    document.body.style.overflow=''
    throw err
  }
}
