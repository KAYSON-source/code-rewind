// Your AI pair programmers: commits they co-authored, and how much you used
// Claude Code, Codex, Gemini CLI, Qwen Code, OpenCode and Aider this year,
// according to their local session logs.
// Only totals leave this module; no prompts, paths or file contents.

import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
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


/** Summary shape shared by the other tools' readers. */
function tally() {
  return {
    /** @type {Set<string>} */ sessions: new Set(),
    /** @type {Map<string, number>} */ days: new Map(),
    /** @type {Map<string, number>} */ models: new Map(),
    prompts: 0,
    tokens: { input: 0, output: 0, cached: 0, total: 0 },
    /** @param {string} session @param {number} ts */
    prompt(session, ts) {
      this.prompts++
      this.sessions.add(session)
      const day = localDay(ts)
      this.days.set(day, (this.days.get(day) ?? 0) + 1)
    },
    /** @param {string} session @param {{input?: number, output?: number, cached?: number, total?: number}} u @param {string | null | undefined} model */
    usage(session, u, model) {
      this.sessions.add(session)
      const input = u.input ?? 0
      const output = u.output ?? 0
      const cached = u.cached ?? 0
      this.tokens.input += input
      this.tokens.output += output
      this.tokens.cached += cached
      this.tokens.total += u.total ?? input + output + cached
      if (model) this.models.set(model, (this.models.get(model) ?? 0) + output)
    },
    done() {
      if (!this.sessions.size) return null
      return { sessions: this.sessions.size, prompts: this.prompts, activeDays: this.days.size, tokens: this.tokens, topModel: topKey(this.models) }
    },
  }
}

/** @param {string} s @param {number} year */
function inYear(s, year) {
  const ts = typeof s === 'number' ? s : Date.parse(s)
  return !Number.isNaN(ts) && new Date(ts).getFullYear() === year ? ts : null
}

/** Skip files last written before the year began. @param {string} file @param {number} year */
function touchedSince(file, year) {
  try {
    return statSync(file).mtimeMs >= Date.UTC(year, 0, 1) - 86400000
  } catch {
    return false
  }
}

/**
 * Gemini CLI: ~/.gemini/tmp/<project>/chats/session-*.jsonl (older versions: .json).
 * @param {number} year
 * @param {string} [root]
 */
export async function readGemini(year, root) {
  const base = root ?? join(process.env.GEMINI_CLI_HOME ?? homedir(), '.gemini', 'tmp')
  const files = listFiles(base, (f) => /[\\/]chats[\\/].*\.jsonl?$/.test(f)).filter((f) => touchedSince(f, year))
  if (!files.length) return null
  const t = tally()
  for (const file of files) {
    /** @type {Map<string, any>} */ const messages = new Map()
    let session = file
    const take = (/** @type {any} */ m) => {
      if (m && typeof m.id === 'string' && typeof m.type === 'string') messages.set(m.id, m)
    }
    if (file.endsWith('.json')) {
      try {
        const doc = JSON.parse(readFileSync(file, 'utf8'))
        session = doc.sessionId ?? file
        for (const m of doc.messages ?? []) take(m)
      } catch {
        continue
      }
    } else {
      await eachLine(file, (line) => {
        if (!line.startsWith('{')) return
        try {
          const r = JSON.parse(line)
          if (r.sessionId && !r.type) session = r.sessionId
          else take(r)
        } catch {}
      })
    }
    for (const m of messages.values()) {
      const ts = inYear(m.timestamp, year)
      if (ts === null) continue
      if (m.type === 'user') t.prompt(session, ts)
      else if (m.type === 'gemini' && m.tokens) {
        const k = m.tokens
        t.usage(session, { input: (k.input ?? 0) - (k.cached ?? 0), output: (k.output ?? 0) + (k.thoughts ?? 0), cached: k.cached ?? 0, total: k.total }, m.model)
      }
    }
  }
  return t.done()
}

/**
 * Qwen Code: JSONL chat records under ~/.qwen, one file per session.
 * @param {number} year
 * @param {string} [root]
 */
export async function readQwen(year, root) {
  const base = root ?? join(homedir(), '.qwen')
  const files = listFiles(base, (f) => /[\\/]chats[\\/][^\\/]+\.jsonl$/.test(f)).filter((f) => touchedSince(f, year))
  if (!files.length) return null
  const t = tally()
  for (const file of files) {
    /** @type {Set<string>} */ const seen = new Set()
    await eachLine(file, (line) => {
      if (!line.includes(`"${year}-`)) return
      let r
      try {
        r = JSON.parse(line)
      } catch {
        return
      }
      const ts = inYear(r?.timestamp, year)
      if (ts === null) return
      if (r.uuid) {
        if (seen.has(r.uuid)) return
        seen.add(r.uuid)
      }
      const session = r.sessionId ?? file
      if (r.type === 'user' && !r.subtype) t.prompt(session, ts)
      else if (r.type === 'assistant' && r.usageMetadata) {
        const u = r.usageMetadata
        const cached = u.cachedContentTokenCount ?? 0
        t.usage(session, { input: (u.promptTokenCount ?? 0) - cached, output: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0), cached, total: u.totalTokenCount }, r.model)
      }
    })
  }
  return t.done()
}

/**
 * OpenCode: one JSON file per message under ~/.local/share/opencode/storage/message/<session>/.
 * @param {number} year
 * @param {string} [root]
 */
export async function readOpenCode(year, root) {
  const data = process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share')
  const base = root ?? join(data, 'opencode', 'storage', 'message')
  const files = listFiles(base, (f) => f.endsWith('.json')).filter((f) => touchedSince(f, year))
  if (!files.length) return null
  const t = tally()
  for (const file of files) {
    let m
    try {
      m = JSON.parse(readFileSync(file, 'utf8'))
    } catch {
      continue
    }
    const ts = inYear(m?.time?.created, year)
    if (ts === null) continue
    const session = m.sessionID ?? file
    if (m.role === 'user') t.prompt(session, ts)
    else if (m.role === 'assistant' && m.tokens) {
      const k = m.tokens
      const cached = (k.cache?.read ?? 0) + (k.cache?.write ?? 0)
      t.usage(session, { input: k.input ?? 0, output: (k.output ?? 0) + (k.reasoning ?? 0), cached }, m.modelID)
    }
  }
  return t.done()
}

/** "2.3k" -> 2300, "1.1M" -> 1100000. @param {string} s */
function tokenCount(s) {
  const m = /^([\d.,]+)\s*([kKmM]?)$/.exec(s.trim())
  if (!m) return 0
  const n = Number(m[1].replace(/,/g, ''))
  return Math.round(n * (/k/i.test(m[2]) ? 1e3 : /m/i.test(m[2]) ? 1e6 : 1))
}

/**
 * Aider appends to .aider.chat.history.md in each repository it ran in.
 * @param {number} year
 * @param {string[]} repos
 */
export async function readAider(year, repos) {
  const files = [...new Set([...repos, homedir()])].map((r) => join(r, '.aider.chat.history.md')).filter((f) => existsSync(f) && touchedSince(f, year))
  if (!files.length) return null
  const t = tally()
  for (const file of files) {
    /** @type {string | null} */ let session = null
    let ts = 0
    let inPrompt = false
    await eachLine(file, (line) => {
      const start = /^# aider chat started at (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})/.exec(line)
      if (start) {
        const at = Date.parse(`${start[1]}T${start[2]}`)
        session = new Date(at).getFullYear() === year ? `${file}@${start[1]}T${start[2]}` : null
        ts = at
        inPrompt = false
        return
      }
      if (!session) return
      if (line.startsWith('#### ')) {
        // A multi-line prompt is several "#### " lines in a row.
        if (!inPrompt) t.prompt(session, ts)
        inPrompt = true
        return
      }
      inPrompt = false
      const tok = /^> Tokens: ([\d.,]+[kKmM]?) sent(?:, ([\d.,]+[kKmM]?) cache write)?(?:, ([\d.,]+[kKmM]?) cache hit)?, ([\d.,]+[kKmM]?) received/.exec(line)
      if (tok) {
        const cached = tokenCount(tok[2] ?? '0') + tokenCount(tok[3] ?? '0')
        t.usage(session, { input: tokenCount(tok[1]), output: tokenCount(tok[4]), cached }, null)
      }
    })
  }
  return t.done()
}

/** Local logs of AI coding tools, in the order the report lists them. */
export const AI_LOGS = /** @type {const} */ ([
  ['claude', 'Claude Code'],
  ['codex', 'Codex'],
  ['gemini', 'Gemini CLI'],
  ['qwen', 'Qwen Code'],
  ['opencode', 'OpenCode'],
  ['aider', 'Aider'],
])

/** @param {number} year @param {string[]} [repos] repository roots, for Aider's per-repo history */
export async function readAiUsage(year, repos = []) {
  const safe = (/** @type {Promise<any>} */ p) => p.catch(() => null)
  const [claude, codex, gemini, qwen, opencode, aider] = await Promise.all([
    safe(readClaudeCode(year)),
    safe(readCodex(year)),
    safe(readGemini(year)),
    safe(readQwen(year)),
    safe(readOpenCode(year)),
    safe(readAider(year, repos)),
  ])
  return { claude, codex, gemini, qwen, opencode, aider }
}
