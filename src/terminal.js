// The summary printed in the terminal: a few headline numbers, a dot calendar
// of the year, and where the full report went.

import { STRINGS, fill } from './i18n.js'

/** @typedef {import('./stats.js').Stats} Stats */

/**
 * @param {NodeJS.WriteStream} stream
 */
export function colorSupport(stream) {
  if ('NO_COLOR' in process.env) return 0
  if (process.env.FORCE_COLOR) return 3
  if (!stream.isTTY) return 0
  const ct = process.env.COLORTERM ?? ''
  if (/truecolor|24bit/i.test(ct)) return 3
  if (/256/.test(process.env.TERM ?? '')) return 2
  return process.platform === 'win32' ? 3 : 1
}

/** Ink colours, matching the report. */
const INK = {
  blue: [96, 128, 255],
  pink: [255, 92, 170],
  dim: [140, 146, 170],
}

/** @param {number} level */
export function makePaint(level) {
  /** @param {number[]} rgb @param {string} s */
  const fg = (rgb, s) => {
    if (!level) return s
    if (level >= 3) return `\x1b[38;2;${rgb[0]};${rgb[1]};${rgb[2]}m${s}\x1b[39m`
    if (level === 2) {
      const c = 16 + 36 * Math.round((rgb[0] / 255) * 5) + 6 * Math.round((rgb[1] / 255) * 5) + Math.round((rgb[2] / 255) * 5)
      return `\x1b[38;5;${c}m${s}\x1b[39m`
    }
    return `\x1b[3${rgb[2] > rgb[0] ? 4 : 5}m${s}\x1b[39m`
  }
  return {
    fg,
    bold: (/** @type {string} */ s) => (level ? `\x1b[1m${s}\x1b[22m` : s),
    dim: (/** @type {string} */ s) => fg(INK.dim, s),
    blue: (/** @type {string} */ s) => fg(INK.blue, s),
    pink: (/** @type {string} */ s) => fg(INK.pink, s),
  }
}

/**
 * Dot calendar: 7 rows (Sun..Sat) by ~53 week columns.
 * @param {Stats} s
 * @param {ReturnType<typeof makePaint>} paint
 * @param {number} level
 */
export function calendar(s, paint, level) {
  const start = Date.UTC(s.year, 0, 1)
  const firstWeekday = new Date(start).getUTCDay()
  const days = s.totals.daysInYear
  const weeks = Math.ceil((days + firstWeekday) / 7)
  const max = Math.max(1, ...Object.values(s.daily))
  const glyphs = level ? ['·', '•', '●', '●', '●'] : ['.', 'o', 'O', '@', '#']
  const shades = [INK.dim, [60, 86, 200], [80, 112, 240], [120, 150, 255], INK.pink]
  /** @type {string[]} */ const rows = []
  for (let wd = 0; wd < 7; wd++) {
    let row = ''
    for (let w = 0; w < weeks; w++) {
      const idx = w * 7 + wd - firstWeekday
      if (idx < 0 || idx >= days) {
        row += ' '
        continue
      }
      const day = new Date(start + idx * 86400000).toISOString().slice(0, 10)
      const n = s.daily[day] ?? 0
      const lvl = n === 0 ? 0 : n === max ? 4 : Math.min(3, 1 + Math.floor((n / max) * 3))
      row += level ? paint.fg(shades[lvl], glyphs[lvl]) : glyphs[lvl]
    }
    rows.push(row)
  }
  return rows
}

/** @param {number[]} values */
export function sparkline(values) {
  const bars = '▁▂▃▄▅▆▇█'
  const max = Math.max(1, ...values)
  return values.map((v) => (v === 0 ? ' ' : bars[Math.min(7, Math.floor((v / max) * 7.99))])).join('')
}

/**
 * @param {Stats} s
 * @param {{ lang: 'en' | 'zh', level: number, reportPath?: string, opened?: boolean }} opts
 */
export function renderSummary(s, opts) {
  const t = STRINGS[opts.lang]
  const p = makePaint(opts.level)
  const nf = new Intl.NumberFormat(t.locale)
  const dateFmt = new Intl.DateTimeFormat(t.locale, { month: 'short', day: 'numeric', timeZone: 'UTC' })
  const fmtDay = (/** @type {string} */ d) => dateFmt.format(new Date(`${d}T00:00:00Z`))
  const out = ['']
  const title = s.mode === 'everyone' ? fill(t.title, { year: s.year }) : fill(t.titleFor, { who: s.who, year: s.year })
  out.push(`  ${p.bold(title)}`)
  out.push('')
  const headline = [
    `${p.bold(p.blue(nf.format(s.totals.commits)))} ${opts.lang === 'zh' ? '次提交' : fill(t.commitsShort, { n: s.totals.commits })}`,
    `${p.blue('+' + nf.format(s.totals.additions))} ${p.pink('−' + nf.format(s.totals.deletions))} ${t.linesShort}`,
    opts.lang === 'zh' ? `活跃 ${p.bold(nf.format(s.totals.activeDays))} 天` : `${p.bold(nf.format(s.totals.activeDays))} active ${s.totals.activeDays === 1 ? 'day' : 'days'}`,
    opts.lang === 'zh' ? `最长连续 ${p.bold(nf.format(s.streak.days))} 天` : `${p.bold(nf.format(s.streak.days))}-day streak`,
  ]
  out.push(`  ${headline.join(p.dim('   '))}`)
  out.push('')
  const labels = t.weekdaysShort
  calendar(s, p, opts.level).forEach((row, i) => {
    const label = i % 2 === 1 ? labels[i].padEnd(opts.lang === 'zh' ? 3 : 4) : opts.lang === 'zh' ? '   ' : '    '
    out.push(`  ${p.dim(label)}${row}`)
  })
  out.push('')

  /** @type {[string, string][]} */ const rows = []
  const peak = `${String(s.peakHour).padStart(2, '0')}:00`
  rows.push([t.tPeak, `${p.bold(peak)}  ${p.blue(sparkline(s.byHour))}`])
  if (s.languages[0]) {
    const l = s.languages[0]
    const width = 20
    const filled = Math.max(1, Math.round(l.share * width))
    rows.push([t.tTopLang, `${p.bold(l.name)} ${Math.round(l.share * 100)}%  ${p.blue('━'.repeat(filled))}${p.dim((opts.level ? '━' : '·').repeat(width - filled))}`])
  }
  if (s.busiestDay.day) rows.push([t.tBusiest, `${p.bold(fmtDay(s.busiestDay.day))}  ${p.dim(`${s.busiestDay.commits} ${fill(t.commitsShort, { n: s.busiestDay.commits })}`)}`])
  if (s.ai.coAuthored) rows.push([t.tAiCommits, p.bold(nf.format(s.ai.coAuthored))])
  const [pname, pdesc] = t.personas[/** @type {keyof typeof t.personas} */ (s.persona.primary)]
  rows.push([t.tPersona, `${p.bold(p.pink(pname))}  ${p.dim(pdesc)}`])

  const w = Math.max(...rows.map(([k]) => displayWidth(k))) + 3
  for (const [k, v] of rows) out.push(`  ${p.dim(k + ' '.repeat(w - displayWidth(k)))}${v}`)
  out.push('')
  if (opts.reportPath) {
    const what = opts.opened ? t.tOpened : t.tSaved
    out.push(`  ${p.dim(t.tReport + ' '.repeat(Math.max(1, w - displayWidth(t.tReport))))}${opts.reportPath} ${p.dim(`(${what})`)}`)
    out.push('')
  }
  return out.join('\n')
}

/** Terminal columns a string takes, counting CJK as two. @param {string} s */
export function displayWidth(s) {
  let n = 0
  for (const ch of s) n += /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/.test(ch) ? 2 : 1
  return n
}
