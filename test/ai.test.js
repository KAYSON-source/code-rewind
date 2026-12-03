import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readClaudeCode, readCodex } from '../src/ai.js'

const jsonl = (/** @type {object[]} */ rows) => rows.map((r) => JSON.stringify(r)).join('\n') + '\n'

test('readClaudeCode counts prompts, sessions and de-duplicated token usage', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'code-rewind-claude-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'proj-a'))
  const usage = { input_tokens: 10, output_tokens: 100, cache_read_input_tokens: 1000, cache_creation_input_tokens: 50 }
  writeFileSync(
    join(root, 'proj-a', 's1.jsonl'),
    jsonl([
      { type: 'user', timestamp: '2026-04-02T10:00:00Z', sessionId: 's1', cwd: '/w/a', message: { role: 'user', content: 'make it faster' } },
      { type: 'assistant', timestamp: '2026-04-02T10:00:05Z', sessionId: 's1', message: { id: 'm1', model: 'claude-opus-5-5', usage } },
      // the same message streamed twice must count once
      { type: 'assistant', timestamp: '2026-04-02T10:00:06Z', sessionId: 's1', message: { id: 'm1', model: 'claude-opus-5-5', usage } },
      { type: 'user', timestamp: '2026-04-02T10:00:07Z', sessionId: 's1', message: { role: 'user', content: [{ type: 'tool_result', content: 'ok' }] } },
      { type: 'user', timestamp: '2025-04-02T10:00:00Z', sessionId: 'old', message: { role: 'user', content: 'last year' } },
      'not json',
    ]),
  )
  const r = await readClaudeCode(2026, [root])
  assert.ok(r)
  assert.equal(r.sessions, 1)
  assert.equal(r.prompts, 1)
  assert.equal(r.replies, 1)
  assert.equal(r.tokens.output, 100)
  assert.equal(r.tokens.total, 1160)
  assert.equal(r.topModel, 'claude-opus-5-5')
  assert.equal(await readClaudeCode(2026, [join(root, 'missing')]), null)
})

test('readCodex takes the final cumulative usage of each session', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'code-rewind-codex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, 'sessions', '2026', '03', '04')
  mkdirSync(dir, { recursive: true })
  const tc = (total, output) => ({ type: 'event_msg', payload: { type: 'token_count', info: { total_token_usage: { input_tokens: total - output, output_tokens: output, total_tokens: total } } } })
  writeFileSync(
    join(dir, 'rollout-2026-03-04T09-00-00-abc.jsonl'),
    jsonl([
      { type: 'turn_context', payload: { model: 'gpt-test' } },
      { type: 'event_msg', payload: { type: 'task_started' } },
      tc(500, 20),
      { type: 'event_msg', payload: { type: 'task_started' } },
      tc(1200, 70),
    ]),
  )
  const r = await readCodex(2026, root)
  assert.ok(r)
  assert.equal(r.sessions, 1)
  assert.equal(r.prompts, 2)
  assert.equal(r.tokens.total, 1200)
  assert.equal(r.tokens.output, 70)
  assert.equal(r.topModel, 'gpt-test')
  assert.equal(await readCodex(2025, root), null)
})
