import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildReport, scriptJson } from '../src/report/build.js'
import { computeStats } from '../src/stats.js'
import { demoAi, demoCommits } from '../src/demo.js'
import { renderSummary } from '../src/terminal.js'
import { STRINGS, fill, resolveLang } from '../src/i18n.js'

const stats = computeStats(demoCommits(2025), { year: 2025, who: 'Ada', mode: 'me', repoCount: 5, ai: demoAi() })

test('fill handles plurals and plain placeholders', () => {
  assert.equal(fill('{n} {n|commit|commits}', { n: 1 }), '1 commit')
  assert.equal(fill('{n} {n|commit|commits}', { n: '1,204' }), '1,204 commits')
  assert.equal(fill('hi {who}, {missing}', { who: 'Ada' }), 'hi Ada, {missing}')
})

test('demo data is deterministic and full', () => {
  const again = computeStats(demoCommits(2025), { year: 2025, who: 'Ada', mode: 'me', repoCount: 5, ai: demoAi() })
  assert.deepEqual(again.totals, stats.totals)
  assert.ok(stats.totals.commits > 500)
  assert.ok(stats.longestBreak.days >= 14)
})

test('scriptJson cannot close the script element', () => {
  const out = scriptJson({ s: '</script><script>alert(1)</script> ' })
  assert.ok(!out.includes('</script>'))
  assert.ok(!out.includes(' '))
  assert.deepEqual(JSON.parse(out), { s: '</script><script>alert(1)</script> ' })
})

test('report is one self-contained HTML file', () => {
  const html = buildReport({ ...stats, who: '<b>Ada</b>' }, { lang: 'en', version: '0.0.0' })
  assert.ok(html.startsWith('<!DOCTYPE html>'))
  assert.ok(!html.includes('{{'))
  assert.ok(!html.includes('/*{{'))
  assert.ok(html.includes('<title>&lt;b&gt;Ada&lt;/b&gt;&#39;s 2025, rewound</title>'))
  assert.ok(!/<(script|link|img)[^>]+(src|href)=["']https?:/i.test(html), 'no external resources')
})

test('terminal summary renders in every language, with and without color', () => {
  for (const lang of /** @type {(keyof typeof STRINGS)[]} */ (Object.keys(STRINGS))) {
    for (const level of [0, 3]) {
      const out = renderSummary(stats, { lang, level, reportPath: '/tmp/x.html', opened: true })
      assert.ok(out.includes('/tmp/x.html'))
      if (!level) assert.ok(!out.includes('\x1b['))
    }
  }
})

test('every language has every string', () => {
  const shape = (/** @type {any} */ o) => Object.keys(o).sort().join()
  for (const [lang, t] of Object.entries(STRINGS)) {
    assert.equal(shape(t), shape(STRINGS.en), lang)
    assert.equal(shape(t.personas), shape(STRINGS.en.personas), lang)
    assert.equal(shape(t.msgTypes), shape(STRINGS.en.msgTypes), lang)
    assert.equal(t.weekdays.length, 7, lang)
    assert.equal(t.months.length, 12, lang)
  }
})

test('language is picked from --lang or the environment', () => {
  assert.equal(resolveLang('ko'), 'ko')
  assert.equal(resolveLang('ko-KR'), 'ko')
  assert.equal(resolveLang('zh_CN.UTF-8'), 'zh')
  assert.equal(resolveLang('en'), 'en')
})

test('renderCard draws a self-contained, escaped SVG in every language', async () => {
  const { renderCard } = await import('../src/card.js')
  const { demoCommits } = await import('../src/demo.js')
  const { computeStats } = await import('../src/stats.js')
  const stats = computeStats(demoCommits(2025), { year: 2025, who: 'A<b>&"c', mode: 'me', repoCount: 5 })
  for (const lang of Object.keys(STRINGS)) {
    const svg = renderCard(stats, { lang: /** @type {any} */ (lang) })
    assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/)
    assert.ok(!svg.includes('A<b>'), 'name is escaped')
    assert.ok(!/href=|<script|@import|url\(/.test(svg), 'nothing external')
    assert.equal((svg.match(/<circle /g) ?? []).length, 365)
  }
})

test('chooseSource reads GitHub unless asked for local repositories', async () => {
  const { chooseSource } = await import('../src/cli.js')
  assert.equal(chooseSource({}, []), 'github')
  assert.equal(chooseSource({ github: 'octocat' }, []), 'github')
  assert.equal(chooseSource({ demo: true }, []), 'demo')
  assert.equal(chooseSource({ local: true }, []), 'local')
  assert.equal(chooseSource({}, ['~/code']), 'local')
  assert.equal(chooseSource({ author: ['me'] }, []), 'local')
  assert.equal(chooseSource({ everyone: true }, []), 'local')
})
