const editDistance = (a: string, b: string) => {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
  return dp[a.length][b.length]
}

const isSubsequence = (q: string, text: string) => {
  let i = 0
  for (const ch of text) if (ch === q[i] && ++i === q.length) return true
  return false
}

// score one query token against name / email / phone (0 = no match)
const scoreToken = (token: string, name: string, email: string, phone: string) => {
  const digits = token.replace(/\D/g, '')
  let best = 0

  if (digits.length >= 3 && digits.length === token.length) {
    const p = phone.replace(/\D/g, '')
    if (p.endsWith(digits)) best = 90
    else if (p.includes(digits)) best = 80
  }

  const words = `${name} ${email.split('@')[0]}`.split(/[^a-z0-9]+/).filter(Boolean)
  if (words.some((w) => w === token)) best = Math.max(best, 100)
  if (words.some((w) => w.startsWith(token))) best = Math.max(best, 85)
  if (name.includes(token) || email.includes(token)) best = Math.max(best, 70)
  if (token.length >= 3 && words.some((w) => editDistance(token, w.slice(0, token.length + 1)) <= 1))
    best = Math.max(best, 50)
  if (token.length >= 3 && (isSubsequence(token, name) || isSubsequence(token, email)))
    best = Math.max(best, 30)

  return best
}

export const searchScore = (
  query: string,
  t: { user?: { name?: string; email?: string; phone?: string } }
) => {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!tokens.length) return 1
  const name = (t.user?.name || '').toLowerCase()
  const email = (t.user?.email || '').toLowerCase()
  const phone = t.user?.phone || ''
  let total = 0
  for (const tok of tokens) {
    const sc = scoreToken(tok, name, email, phone)
    if (!sc) return 0
    total += sc
  }
  return total / tokens.length
}

