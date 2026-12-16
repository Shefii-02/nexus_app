import { useNavigate } from 'react-router-dom'
import TeacherTable from '../components/TeacherTable'
import { useTeachers, useDeleteTeacher } from '../teacherHooks'
import type { Teacher } from '../teacherService'
import PageHeader from '../../../components/PageHeader'
import Button from '../../../components/Button'
import { useMemo, useState } from 'react'
import { useAppSelector } from '../../../store/hooks'

const PER_PAGE = 20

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

const searchScore = (query: string, t: Teacher) => {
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

const TeacherListPage = () => {
  const navigate = useNavigate()
  const user = useAppSelector((state) => state.auth.user)

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [card, setCard] = useState<'all' | 'active' | 'teaching'>('all')
  const [visible, setVisible] = useState(PER_PAGE)
  const [confirmId, setConfirmId] = useState<number | null>(null)

  const { data, isLoading } = useTeachers({ per_page: 1500 })
  const deleteTeacher = useDeleteTeacher()

  // frontend filter + pagination
  const isActive = (t: Teacher) => (t.status || t.user?.status) === 'active'
  const isTeaching = (t: Teacher) => (t.courses_count ?? 0) > 0

  const counts = useMemo(() => {
    const all = data?.data || []
    return {
      all: all.length,
      active: all.filter(isActive).length,
      teaching: all.filter(isTeaching).length,
    }
  }, [data])

  const filtered = useMemo(() => {
    const q = search.trim()
    return (data?.data || [])
      .filter((t) => card === 'all' || (card === 'active' ? isActive(t) : isTeaching(t)))
      .filter((t) => !status || t.status === status || t.user?.status === status)
      .map((t) => ({ t, score: searchScore(q, t) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => (q ? b.score - a.score : 0) || b.t.id - a.t.id)
      .map((x) => x.t)
  }, [data, search, status, card])

  const teachers = filtered.slice(0, visible)

  const handleEdit = (id: number) => {
    navigate(`/teachers/${id}/edit`)
  }

  const handleDelete = (id: number) => {
    setConfirmId(id)
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <PageHeader
        title="Teachers"
        subtitle="Manage teachers"
        actions={
          // user?.acc_type === 'admin' && (
          <Button onClick={() => navigate('/teachers/create')}>
            + Create Teacher
          </Button>
          // )
        }
      />

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {([
          ['all', 'Total Teachers', counts.all],
          ['active', 'Active Teachers', counts.active],
          ['teaching', 'Teachers with Courses', counts.teaching],
        ] as const).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => { setCard(key); setVisible(PER_PAGE) }}
            className={`rounded-xl border p-4 text-left shadow-sm transition ${
              card === key
                ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="text-sm text-slate-600">{label}</div>
            <div className="mt-1 text-2xl font-semibold text-slate-900">{count}</div>
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-3 gap-3 bg-white">
        {/* SEARCH */}
        <div className=" p-4 w-full rounded-xl shadow-sm">
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setVisible(PER_PAGE) }}
            placeholder="Search name, mobile or email..."
            className="w-full md:w-801 border p-2 rounded"
          />
        </div>

        <div className=" p-4 rounded-xl shadow-sm">

          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value); setVisible(PER_PAGE) }}
            className="w-full md:w-80 border p-2 rounded"
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* TABLE */}
      <TeacherTable
        teachers={teachers}
        loading={isLoading}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onView={(id) => navigate(`/teachers/${id}`)}
      />

      {visible < filtered.length && (
        <div className="flex justify-center">
          <Button onClick={() => setVisible((v) => v + PER_PAGE)}>
            Load more ({filtered.length - visible} remaining)
          </Button>
        </div>
      )}
    </div>
  )
}

export default TeacherListPage