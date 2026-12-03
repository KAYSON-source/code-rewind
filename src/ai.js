// Your AI pair programmers: commits they co-authored, and how much you used
// Claude Code and Codex this year according to their local session logs.
// Only totals leave this module; no prompts, paths or file contents.

import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

/** Tool name -> pattern matched against co-author trailers and commit text. */
const TOOL_PATTERNS = /** @type {const} */ ([
  ['Claude', /\bclaude\b|anthropic\.com/i],
  ['Copilot', /copilot/i],
  ['Cursor', /\bcursor(agent)?\b|cursor\.(com|sh)/i],
  ['Codex', /\bcodex\b|openai\.com/i],
  ['Gemini', /\bgemini\b|\bjules\b/i],
  ['Devin', /\bdevin\b/i],
  ['Aider', /\baider\b/i],
  ['Windsurf', /windsurf|codeium/i],
  ['Amp', /ampcode\.com|\bamp\b <amp@/i],
])

/**
 * Which AI tools a commit credits, from Co-authored-by trailers, "Generated with"
 * footers, and aider's "aider:" subject prefix.
 * @param {import('./git.js').Commit} c
 * @returns {string[]}
 */
export function aiToolsInCommit(c) {
  /** @type {Set<string>} */ const found = new Set()
  const sources = [...c.coAuthors]
  const generated = /generated (with|by)[^\n]*/i.exec(c.body)
  if (generated) sources.push(generated[0])
  if (/^aider:/i.test(c.subject)) found.add('Aider')
  for (const s of sources) {
    for (const [tool, re] of TOOL_PATTERNS) {
      if (re.test(s)) {
        found.add(tool)
        break
      }
    }
  }
  return [...found]
}

/**
 * @param {string} dir
 * @param {(file: string) => boolean} keep
 * @param {string[]} [out]
 */
function listFiles(dir, keep, out = []) {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of entries) {
    const p = join(dir, e.name)
    if (e.isDirectory()) listFiles(p, keep, out)
    else if (e.isFile() && keep(p)) out.push(p)
  }
  return out
}

/** @param {number} ts */
function localDay(ts) {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * @param {string} file
 * @param {(line: string) => void} onLine
 */
async function eachLine(file, onLine) {
  const rl = createInterface({ input: createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity })
  for await (const line of rl) onLine(line)
}

/** @param {Map<string, number>} m */
function topKey(m) {
  let best = null
  let n = -1
  for (const [k, v] of m) if (v > n) [best, n] = [k, v]
  return best
}

/**
 * Claude Code keeps one JSONL file per session under ~/.claude/projects.
 * @param {number} year
 * @param {string[]} [roots]
 */
export async function readClaudeCode(year, roots) {
  const dirs = roots ?? [
    process.env.CLAUDE_CONFIG_DIR ? join(process.env.CLAUDE_CONFIG_DIR, 'projects') : '',
    join(homedir(), '.claude', 'projects'),
    join(homedir(), '.config', 'claude', 'projects'),
  ].filter(Boolean)
  const files = [...new Set(dirs.filter(existsSync).flatMap((d) => listFiles(d, (f) => f.endsWith('.jsonl'))))]
  if (!files.length) return null

  const yearHints = [`"${year}-`, `"${year - 1}-12-31`, `"${year + 1}-01-01`]
  /** @type {Set<string>} */ const sessions = new Set()
  /** @type {Set<string>} */ const projects = new Set()
  /** @type {Map<string, number>} */ const days = new Map()
  /** @type {Set<string>} */ const seenMessages = new Set()
  /** @type {Map<string, number>} */ const models = new Map()
  const tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
  let prompts = 0
  let replies = 0

  for (const file of files) {
    try {
      if (statSync(file).mtimeMs < Date.UTC(year, 0, 1) - 86400000) continue
    } catch {
      continue
    }
    await eachLine(file, (line) => {
      if (!yearHints.some((h) => line.includes(h))) return
      let e
      try {
        e = JSON.parse(line)
      } catch {
        return
      }
      if (!e || typeof e.timestamp !== 'string') return
      const ts = Date.parse(e.timestamp)
      if (Number.isNaN(ts) || new Date(ts).getFullYear() !== year) return
      if (e.type === 'user' && !e.isMeta && !e.isSidechain && isHumanPrompt(e.message)) {
        prompts++
        if (e.sessionId) sessions.add(e.sessionId)
        if (e.cwd) projects.add(e.cwd)
        const day = localDay(ts)
        days.set(day, (days.get(day) ?? 0) + 1)
      } else if (e.type === 'assistant' && e.message?.usage) {
        const id = e.message.id ?? e.uuid
        if (id && seenMessages.has(id)) return
        if (id) seenMessages.add(id)
        replies++
        const u = e.message.usage
        tokens.input += u.input_tokens ?? 0
        tokens.output += u.output_tokens ?? 0
        tokens.cacheRead += u.cache_read_input_tokens ?? 0
        tokens.cacheWrite += u.cache_creation_input_tokens ?? 0
        const model = e.message.model
        if (model && !model.startsWith('<')) models.set(model, (models.get(model) ?? 0) + (u.output_tokens ?? 0))
        if (e.sessionId) sessions.add(e.sessionId)
      }
    })
  }
  if (!sessions.size && !prompts) return null
  const busiest = topKey(days)
  return {
    sessions: sessions.size,
    projects: projects.size,
    prompts,
    replies,
    activeDays: days.size,
    busiestDay: busiest ? { day: busiest, prompts: days.get(busiest) ?? 0 } : null,
    tokens: { ...tokens, total: tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite },
    topModel: topKey(models),
  }
}

/** A real prompt typed by a person, as opposed to a tool result fed back to the model. */
function isHumanPrompt(/** @type {any} */ message) {
  if (!message || message.role !== 'user') return false
  if (typeof message.content === 'string') return !message.content.startsWith('<')
  if (Array.isArray(message.content)) return message.content.some((p) => p?.type === 'text' && !String(p.text).startsWith('<'))
  return false
}

/**
 * Codex writes ~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl, one file per session.
 * @param {number} year
 * @param {string} [root]
 */
export async function readCodex(year, root) {
  const base = root ?? process.env.CODEX_HOME ?? join(homedir(), '.codex')
  const files = [
    ...listFiles(join(base, 'sessions', String(year)), (f) => f.endsWith('.jsonl')),
    ...listFiles(join(base, 'archived_sessions'), (f) => f.endsWith('.jsonl') && f.includes(`rollout-${year}-`)),
  ]
  if (!files.length) return null

  /** @type {Map<string, number>} */ const days = new Map()
  /** @type {Map<string, number>} */ const models = new Map()
  const tokens = { input: 0, output: 0, cached: 0, total: 0 }
  let prompts = 0
  let sessions = 0

  for (const file of files) {
    const m = /rollout-(\d{4})-(\d{2})-(\d{2})T/.exec(file)
    if (!m || Number(m[1]) !== year) continue
    sessions++
    const day = `${m[1]}-${m[2]}-${m[3]}`
    days.set(day, (days.get(day) ?? 0) + 1)
    let best = { input: 0, output: 0, cached: 0, total: 0 }
    /** @type {string | null} */ let model = null
    // Older Codex logs a user_message per prompt; newer ones a task_started per turn.
    let userMessages = 0
    let turns = 0
    await eachLine(file, (line) => {
      if (line.includes('"token_count"')) {
        try {
          const u = JSON.parse(line)?.payload?.info?.total_token_usage
          if (u && (u.total_tokens ?? 0) >= best.total) {
            best = { input: u.input_tokens ?? 0, output: u.output_tokens ?? 0, cached: u.cached_input_tokens ?? 0, total: u.total_tokens ?? 0 }
          }
        } catch {}
      } else if (line.includes('"turn_context"')) {
        try {
          model = JSON.parse(line)?.payload?.model ?? model
        } catch {}
      } else if (line.includes('"user_message"') || line.includes('"task_started"')) {
        try {
          const t = JSON.parse(line)?.payload?.type
          if (t === 'user_message') userMessages++
          else if (t === 'task_started') turns++
        } catch {}
      }
    })
    prompts += Math.max(userMessages, turns)
    tokens.input += best.input
    tokens.output += best.output
    tokens.cached += best.cached
    tokens.total += best.total
    if (model) models.set(model, (models.get(model) ?? 0) + best.output)
  }
  if (!sessions) return null
  const busiest = topKey(days)
  return {
    sessions,
    prompts,
    activeDays: days.size,
    busiestDay: busiest ? { day: busiest, sessions: days.get(busiest) ?? 0 } : null,
    tokens,
    topModel: topKey(models),
  }
}

/** @param {number} year */
export async function readAiUsage(year) {
  const [claude, codex] = await Promise.all([
    readClaudeCode(year).catch(() => null),
    readCodex(year).catch(() => null),
  ])
  return { claude, codex }
}
