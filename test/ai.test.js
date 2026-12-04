import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readAider, readClaudeCode, readCodex, readGemini, readOpenCode, readQwen } from '../src/ai.js'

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

test('readGemini reads JSONL and legacy JSON chats', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'code-rewind-gemini-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, 'abc123', 'chats')
  mkdirSync(dir, { recursive: true })
  const reply = (id, total) => ({ id, timestamp: '2026-05-01T12:00:01Z', type: 'gemini', content: 'ok', model: 'gemini-test', tokens: { input: 80, output: 15, cached: 30, thoughts: 5, total } })
  writeFileSync(join(dir, 'session-2026-05-01T12-00-aaaa.jsonl'), jsonl([
    { sessionId: 'g1', projectHash: 'abc123', startTime: '2026-05-01T12:00:00Z' },
    { id: 'u1', timestamp: '2026-05-01T12:00:00Z', type: 'user', content: 'hi' },
    reply('r1', 100),
    { $set: { lastUpdated: '2026-05-01T12:01:00Z' } },
    { id: 'u0', timestamp: '2025-05-01T12:00:00Z', type: 'user', content: 'last year' },
  ]))
  writeFileSync(join(dir, 'session-old.json'), JSON.stringify({ sessionId: 'g2', messages: [{ id: 'u2', timestamp: '2026-06-01T08:00:00Z', type: 'user', content: 'x' }, reply('r2', 100)] }))
  const r = await readGemini(2026, root)
  assert.ok(r)
  assert.equal(r.sessions, 2)
  assert.equal(r.prompts, 2)
  assert.equal(r.tokens.total, 200)
  assert.equal(r.topModel, 'gemini-test')
  assert.equal(await readGemini(2026, join(root, 'missing')), null)
})

test('readQwen counts user prompts and assistant usage once per record', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'code-rewind-qwen-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, 'tmp', 'p1', 'chats')
  mkdirSync(dir, { recursive: true })
  const a = { uuid: 'a1', sessionId: 'q1', timestamp: '2026-02-02T10:00:01Z', type: 'assistant', model: 'qwen3-coder', usageMetadata: { promptTokenCount: 50, candidatesTokenCount: 10, totalTokenCount: 60 } }
  writeFileSync(join(dir, 'q1.jsonl'), jsonl([
    { uuid: 'u1', sessionId: 'q1', timestamp: '2026-02-02T10:00:00Z', type: 'user', message: { role: 'user', parts: [{ text: 'hi' }] } },
    a, a,
    { uuid: 's1', sessionId: 'q1', timestamp: '2026-02-02T10:00:00Z', type: 'system', subtype: 'session_model' },
  ]))
  const r = await readQwen(2026, root)
  assert.ok(r)
  assert.deepEqual([r.sessions, r.prompts, r.tokens.total, r.topModel], [1, 1, 60, 'qwen3-coder'])
})

test('readOpenCode reads per-message JSON files', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'code-rewind-opencode-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, 'ses_1')
  mkdirSync(dir, { recursive: true })
  const at = Date.parse('2026-07-07T09:00:00Z')
  writeFileSync(join(dir, 'msg_1.json'), JSON.stringify({ id: 'msg_1', sessionID: 'ses_1', role: 'user', time: { created: at } }))
  writeFileSync(join(dir, 'msg_2.json'), JSON.stringify({ id: 'msg_2', sessionID: 'ses_1', role: 'assistant', time: { created: at + 1000 }, modelID: 'm-1', tokens: { input: 100, output: 20, reasoning: 5, cache: { read: 300, write: 0 } } }))
  const r = await readOpenCode(2026, root)
  assert.ok(r)
  assert.deepEqual([r.sessions, r.prompts, r.tokens.total, r.topModel], [1, 1, 425, 'm-1'])
})

test('readAider parses chat history sessions, prompts and token lines', async (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'code-rewind-aider-'))
  t.after(() => rmSync(repo, { recursive: true, force: true }))
  writeFileSync(join(repo, '.aider.chat.history.md'), [
    '', '# aider chat started at 2025-12-30 10:00:00', '', '#### old prompt', '',
    '', '# aider chat started at 2026-03-03 21:15:02', '',
    '#### add a cache', '#### to the loader', '', 'Sure, here is the change.', '',
    '> Tokens: 2.3k sent, 156 received. Cost: $0.01 message, $0.01 session.', '',
    '#### now test it', '',
    '> Tokens: 1.1k sent, 1.2k cache hit, 80 received. Cost: $0.00 message, $0.01 session.', '',
  ].join('\n'))
  const r = await readAider(2026, [repo])
  assert.ok(r)
  assert.equal(r.sessions, 1)
  assert.equal(r.prompts, 2)
  assert.equal(r.tokens.input, 3400)
  assert.equal(r.tokens.output, 236)
  assert.equal(r.tokens.total, 3400 + 236 + 1200)
})
