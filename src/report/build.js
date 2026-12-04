// Assemble the single-file HTML report: template + styles + script + data.
// The result has no external requests, so it works offline and leaks nothing.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { STRINGS, fill } from '../i18n.js'

const here = dirname(fileURLToPath(import.meta.url))
const read = (/** @type {string} */ f) => readFileSync(join(here, f), 'utf8')

/** Make JSON safe to drop inside a <script> element. @param {unknown} value */
export function scriptJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`)
}

/** @param {string} s */
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
}

/**
 * @param {import('../stats.js').Stats} stats
 * @param {{ lang: import('../i18n.js').Lang, version: string, demo?: boolean, autoLang?: boolean }} opts
 */
export function buildReport(stats, opts) {
  const t = STRINGS[opts.lang]
  const title = stats.mode === 'everyone' ? fill(t.title, { year: stats.year }) : fill(t.titleFor, { who: stats.who, year: stats.year })
  return read('template.html')
    .replace('{{lang}}', t.locale)
    .replace('{{title}}', () => escapeHtml(title))
    .replace('/*{{css}}*/', () => read('report.css'))
    .replace('/*{{data}}*/', () => `window.REWIND = ${scriptJson({ stats, strings: STRINGS, lang: opts.lang, version: opts.version, demo: !!opts.demo, autoLang: !!opts.autoLang })};`)
    .replace('/*{{video}}*/', () => read('video.js'))
    .replace('/*{{js}}*/', () => read('report.js'))
}
