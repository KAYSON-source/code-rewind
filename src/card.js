// A small SVG card of the year, for a GitHub profile README.
// Self-contained: no fonts, images or scripts to load, so GitHub's image proxy shows it as is.

import { STRINGS, fill } from './i18n.js'

const PAPER = '#eceff3'
const BLUE = '#2a46e8'
const INK = '#1b2a8f'
const PINK = '#ff3d9a'
const MUTED = '#5b6492'
const FAINT = '#c9cfdc'
const DISPLAY = `'Avenir Next Condensed','Roboto Condensed','Arial Narrow','PingFang SC','Microsoft YaHei','Apple SD Gothic Neo','Malgun Gothic',sans-serif`
const TEXT = `-apple-system,'Segoe UI',Roboto,'PingFang SC','Microsoft YaHei','Apple SD Gothic Neo','Malgun Gothic',sans-serif`

/** @param {string} s */
const x = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)

/** Rough rendered width, to size text that has to fit: CJK glyphs are about twice as wide. @param {string} s @param {number} size */
function textWidth(s, size, condensed = false) {
  let w = 0
  for (const ch of s) w += /[ᄀ-ᇿ⺀-꓏가-힯豈-﫿＀-￯]/.test(ch) ? 1 : /[0-9]/.test(ch) ? 0.56 : 0.58
  return w * size * (condensed ? 0.78 : 1)
}

/** Largest size up to max at which s fits width. @param {string} s @param {number} max @param {number} width */
function fit(s, max, width, condensed = false) {
  let size = max
  while (size > 10 && textWidth(s, size, condensed) > width) size -= 1
  return size
}

/**
 * @param {import('./stats.js').Stats} s
 * @param {{ lang: import('./i18n.js').Lang }} opts
 */
export function renderCard(s, opts) {
  const t = STRINGS[opts.lang]
  const nf = new Intl.NumberFormat(t.locale)
  const compact = new Intl.NumberFormat(t.locale, { notation: 'compact', maximumFractionDigits: 1 })
  const W = 880
  const H = 484
  const M = 40
  const T = s.totals
  const title = s.mode === 'everyone' ? fill(t.title, { year: s.year }) : fill(t.titleFor, { who: s.who, year: s.year })
  const [persona] = t.personas[/** @type {keyof typeof t.personas} */ (s.persona.primary)] ?? t.personas.builder

  const parts = []
  parts.push(`<rect width="${W}" height="${H}" rx="18" fill="${PAPER}"/>`)
  parts.push(`<text x="${M}" y="${M + 12}" font-family="${TEXT}" font-size="15" font-weight="600" fill="${MUTED}">code-rewind</text>`)
  parts.push(`<text x="${W - M}" y="${M + 12}" font-family="${TEXT}" font-size="15" font-weight="600" fill="${MUTED}" text-anchor="end">${s.year}</text>`)
  const titleSize = fit(title, 30, 420, true)
  parts.push(`<text x="${M}" y="${M + 58}" font-family="${DISPLAY}" font-stretch="condensed" font-size="${titleSize}" font-weight="700" fill="${INK}">${x(title)}</text>`)

  // The commit count, printed twice like two riso inks slightly out of register.
  const big = nf.format(T.commits)
  const bigSize = fit(big, 132, 400, true)
  const by = M + 58 + bigSize * 0.92
  const bigText = (/** @type {string} */ fillColor, /** @type {number} */ dx) =>
    `<text x="${M - 4 + dx}" y="${by + dx}" font-family="${DISPLAY}" font-stretch="condensed" font-size="${bigSize}" font-weight="800" fill="${fillColor}" style="mix-blend-mode:multiply">${x(big)}</text>`
  parts.push(bigText(PINK, 5), bigText(BLUE, 0))
  parts.push(`<text x="${M}" y="${by + 44}" font-family="${DISPLAY}" font-stretch="condensed" font-size="26" font-weight="700" fill="${PINK}">${x(fill(t.posterUnit, { n: T.commits }))}</text>`)

  // Persona sticker
  const ps = fit(persona, 26, 330, true)
  const pw = textWidth(persona, ps, true) + ps * 0.9
  const py = by + 70
  parts.push(`<g transform="translate(${M + 2} ${py}) rotate(-2.5)"><rect x="4" y="4" width="${pw.toFixed(1)}" height="${ps * 1.45}" fill="${BLUE}"/><rect width="${pw.toFixed(1)}" height="${ps * 1.45}" fill="${PINK}"/><text x="${ps * 0.45}" y="${ps * 1.06}" font-family="${DISPLAY}" font-stretch="condensed" font-size="${ps}" font-weight="800" fill="${PAPER}">${x(persona)}</text></g>`)

  // Numbers on the right
  const rows = [
    [t.ovLines, compact.format(T.additions + T.deletions)],
    [t.ovActive, nf.format(T.activeDays)],
    [t.ovStreak, fill(t.posterDays, { n: nf.format(s.streak.days) })],
    [t.tTopLang, s.languages[0]?.name ?? '—'],
    [t.tPeak, `${String(s.peakHour).padStart(2, '0')}:00`],
  ]
  const ai = s.ai.coAuthored ? [t.tAiCommits, nf.format(s.ai.coAuthored)] : null
  if (ai) rows.push(ai)
  const rx = 500
  const rowH = 38
  const ry = M + 62 + (6 - rows.length) * (rowH / 2)
  rows.forEach(([k, v], i) => {
    const y = ry + i * rowH
    parts.push(`<text x="${rx}" y="${y}" font-family="${TEXT}" font-size="${fit(k, 15, 200)}" fill="${MUTED}">${x(k)}</text>`)
    parts.push(`<text x="${W - M}" y="${y}" font-family="${DISPLAY}" font-stretch="condensed" font-size="${fit(v, 24, 140, true)}" font-weight="800" fill="${BLUE}" text-anchor="end">${x(v)}</text>`)
    parts.push(`<line x1="${rx}" x2="${W - M}" y1="${y + 12}" y2="${y + 12}" stroke="${FAINT}" stroke-width="1"/>`)
  })

  // One dot per day
  const start = Date.UTC(s.year, 0, 1)
  const first = new Date(start).getUTCDay()
  const weeks = Math.ceil((T.daysInYear + first) / 7)
  const cell = (W - 2 * M) / weeks
  const top = H - M - 7 * cell + 4
  const max = Math.max(1, ...Object.values(s.daily))
  const dots = []
  for (let i = 0; i < T.daysInYear; i++) {
    const day = new Date(start + i * 86400000).toISOString().slice(0, 10)
    const n = s.daily[day] || 0
    const cx = M + Math.floor((i + first) / 7) * cell + cell / 2
    const cy = top + ((i + first) % 7) * cell + cell / 2
    const r = n ? cell * (0.17 + 0.3 * Math.sqrt(n / max)) : cell * 0.1
    dots.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(2)}" fill="${!n ? FAINT : n === max ? PINK : BLUE}"/>`)
  }
  parts.push(`<g>${dots.join('')}</g>`)

  const label = `${title}: ${big} ${fill(t.posterUnit, { n: T.commits })}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${x(label)}"><title>${x(label)}</title>${parts.join('')}</svg>\n`
}
