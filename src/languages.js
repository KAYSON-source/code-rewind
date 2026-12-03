// Map file paths to languages, and decide which files are noise
// (lockfiles, build output, vendored code) that should not count as "your code".

/** @type {Record<string, string>} extension (lowercase, no dot) -> language */
const EXT = {
  js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', jsx: 'JavaScript',
  ts: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript', tsx: 'TypeScript',
  py: 'Python', pyi: 'Python', ipynb: 'Jupyter',
  go: 'Go',
  rs: 'Rust',
  java: 'Java',
  kt: 'Kotlin', kts: 'Kotlin',
  scala: 'Scala',
  swift: 'Swift',
  m: 'Objective-C', mm: 'Objective-C',
  c: 'C', h: 'C',
  cc: 'C++', cpp: 'C++', cxx: 'C++', hpp: 'C++', hh: 'C++', hxx: 'C++',
  cs: 'C#',
  fs: 'F#',
  rb: 'Ruby',
  php: 'PHP',
  dart: 'Dart',
  lua: 'Lua',
  r: 'R',
  jl: 'Julia',
  ex: 'Elixir', exs: 'Elixir',
  erl: 'Erlang',
  hs: 'Haskell',
  ml: 'OCaml', mli: 'OCaml',
  clj: 'Clojure', cljs: 'Clojure',
  zig: 'Zig',
  nim: 'Nim',
  sol: 'Solidity',
  vue: 'Vue',
  svelte: 'Svelte',
  astro: 'Astro',
  html: 'HTML', htm: 'HTML',
  css: 'CSS', scss: 'SCSS', sass: 'SCSS', less: 'Less',
  sh: 'Shell', bash: 'Shell', zsh: 'Shell', fish: 'Shell',
  ps1: 'PowerShell',
  sql: 'SQL',
  md: 'Markdown', mdx: 'Markdown',
  rst: 'reStructuredText',
  tex: 'TeX',
  json: 'JSON', jsonc: 'JSON',
  yml: 'YAML', yaml: 'YAML',
  toml: 'TOML',
  xml: 'XML',
  graphql: 'GraphQL', gql: 'GraphQL',
  proto: 'Protobuf',
  tf: 'Terraform', hcl: 'Terraform',
  gd: 'GDScript',
  glsl: 'GLSL', wgsl: 'WGSL', hlsl: 'HLSL',
  elm: 'Elm',
  vim: 'Vim Script',
  nix: 'Nix',
  pl: 'Perl',
}

/** @type {Record<string, string>} exact basename -> language */
const NAMES = {
  dockerfile: 'Dockerfile',
  makefile: 'Makefile',
  'cmakelists.txt': 'CMake',
  rakefile: 'Ruby',
  gemfile: 'Ruby',
  justfile: 'Just',
}

/** Colors roughly follow GitHub linguist so languages look familiar. */
export const LANGUAGE_COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', Go: '#00ADD8',
  Rust: '#dea584', Java: '#b07219', Kotlin: '#A97BFF', Scala: '#c22d40', Swift: '#F05138',
  'Objective-C': '#438eff', C: '#555555', 'C++': '#f34b7d', 'C#': '#178600', 'F#': '#b845fc',
  Ruby: '#701516', PHP: '#4F5D95', Dart: '#00B4AB', Lua: '#000080', R: '#198CE7',
  Julia: '#a270ba', Elixir: '#6e4a7e', Erlang: '#B83998', Haskell: '#5e5086', OCaml: '#ef7a08',
  Clojure: '#db5855', Zig: '#ec915c', Nim: '#ffc200', Solidity: '#AA6746', Vue: '#41b883',
  Svelte: '#ff3e00', Astro: '#ff5a03', HTML: '#e34c26', CSS: '#663399', SCSS: '#c6538c',
  Less: '#1d365d', Shell: '#89e051', PowerShell: '#012456', SQL: '#e38c00', Markdown: '#083fa1',
  reStructuredText: '#141414', TeX: '#3D6117', JSON: '#292929', YAML: '#cb171e', TOML: '#9c4221',
  XML: '#0060ac', GraphQL: '#e10098', Protobuf: '#4a8bd6', Terraform: '#7B42BC', GDScript: '#355570',
  GLSL: '#5686a5', WGSL: '#1a5e9a', HLSL: '#aace60', Elm: '#60B5CC', 'Vim Script': '#199f4b',
  Nix: '#7e7eff', Perl: '#0298c3', Jupyter: '#DA5B0B', Dockerfile: '#384d54', Makefile: '#427819',
  CMake: '#DA3434', Just: '#384d54', Other: '#9a9aa5',
}

const NOISE_BASENAMES = new Set([
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'bun.lock', 'npm-shrinkwrap.json',
  'cargo.lock', 'poetry.lock', 'pipfile.lock', 'uv.lock', 'composer.lock', 'gemfile.lock',
  'go.sum', 'podfile.lock', 'pubspec.lock', 'mix.lock', 'flake.lock', 'packages.lock.json',
  '.ds_store',
])

const NOISE_DIRS = /(^|\/)(node_modules|vendor|third_party|bower_components|dist|build|out|coverage|\.next|\.nuxt|\.output|\.svelte-kit|__pycache__|\.venv|venv|target|Pods|DerivedData|\.yarn)\//

const NOISE_SUFFIX = /(\.min\.(js|css)|\.map|\.snap|\.pb\.go|_pb2\.py|\.generated\.\w+|\.g\.dart|\.freezed\.dart)$/i

/**
 * Generated or vendored files that would distort line counts.
 * @param {string} path
 */
export function isNoise(path) {
  const p = path.replace(/\\/g, '/')
  const base = p.slice(p.lastIndexOf('/') + 1).toLowerCase()
  if (NOISE_BASENAMES.has(base)) return true
  if (NOISE_DIRS.test(p)) return true
  if (NOISE_SUFFIX.test(base)) return true
  return false
}

/**
 * @param {string} path
 * @returns {string | null} language name, or null if unknown / not code-like
 */
export function languageOf(path) {
  const p = path.replace(/\\/g, '/')
  const base = p.slice(p.lastIndexOf('/') + 1).toLowerCase()
  if (NAMES[base]) return NAMES[base]
  if (base.startsWith('dockerfile')) return 'Dockerfile'
  const dot = base.lastIndexOf('.')
  if (dot <= 0) return null
  return EXT[base.slice(dot + 1)] ?? null
}

/** @param {string} lang */
export function colorOf(lang) {
  return LANGUAGE_COLORS[/** @type {keyof typeof LANGUAGE_COLORS} */ (lang)] ?? LANGUAGE_COLORS.Other
}
