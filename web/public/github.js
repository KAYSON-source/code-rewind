export function commitFromSearch(item, repo) {
  const a = item?.commit?.author
  const date = String(a?.date ?? '')
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})/.exec(date)
  if (!m) return null
  const [, y, mo, d, h] = m
  const message = String(item.commit.message ?? '')
  const nl = message.indexOf('\n')
  const subject = (nl < 0 ? message : message.slice(0, nl)).trim()
  const body = nl < 0 ? '' : message.slice(nl + 1).trim()
  const coAuthors = []
  const re = /^\s*co-authored-by:\s*(.+?)\s*$/gim
  let c
  while ((c = re.exec(body))) coAuthors.push(c[1])
  return {
    hash: item.sha,
    repo,
    authorName: a.name ?? '',
    authorEmail: String(a.email ?? '').toLowerCase(),
    date,
    ts: Date.parse(date),
    day: `${y}-${mo}-${d}`,
    hour: Number(h),
    weekday: new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d))).getUTCDay(),
    subject,
    body,
    coAuthors,
    files: [],
  }
}
export function displayNames(fullNames) {
  /** @type {Map<string, number>} */ const seen = new Map()
  for (const f of fullNames) seen.set(f.split('/')[1], (seen.get(f.split('/')[1]) ?? 0) + 1)
  return new Map(fullNames.map((f) => [f, (seen.get(f.split('/')[1]) ?? 0) > 1 ? f : f.split('/')[1]]))
}
