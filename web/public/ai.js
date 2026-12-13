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
export const AI_LOGS = /** @type {const} */ ([
  ['claude', 'Claude Code'],
  ['codex', 'Codex'],
  ['gemini', 'Gemini CLI'],
  ['qwen', 'Qwen Code'],
  ['opencode', 'OpenCode'],
  ['aider', 'Aider'],
])
