import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import dayjs from 'dayjs'
import PageHeader from '../../../components/PageHeader'
import Button from '../../../components/Button'
import { searchScore } from '../../../utils/personSearch'
import { useLoadMore } from '../../../hooks/useLoadMore'
import { useRenewalHistory } from '../RenewalHooks'
import RenewalTable from './RenewalTable'

type Card = 'all' | 'paid' | 'pending' | 'month'

const money = (n: number) => `₹${n.toLocaleString('en-IN')}`

const RenewalHistoryPage = () => {
  const navigate = useNavigate()
  const { data, isLoading } = useRenewalHistory()

  const [search, setSearch] = useState('')
  const [card, setCard] = useState<Card>('all')

  const all = data ?? []

  const stats = useMemo(() => {
    const paid = all.filter((r) => r.status === 'paid')
    const month = paid.filter((r) => r.paid_at && dayjs(r.paid_at).isSame(dayjs(), 'month'))
    const sum = (rows: typeof all) => rows.reduce((t, r) => t + Number(r.final_amount || 0), 0)
    return {
      paid,
      pending: all.filter((r) => r.status === 'pending'),
      month,
      collected: sum(paid),
      monthAmount: sum(month),
    }
  }, [all])

  const filtered = useMemo(() => {
    const q = search.trim()
    const ql = q.toLowerCase()
    return all
      .filter((r) => {
        if (card === 'paid') return r.status === 'paid'
        if (card === 'pending') return r.status === 'pending'
        if (card === 'month') return r.status === 'paid' && r.paid_at && dayjs(r.paid_at).isSame(dayjs(), 'month')
        return true
      })
      .map((r) => {
        if (!q) return { r, score: 1 }
        const person = searchScore(q, { user: { name: r.student_detail?.name, email: r.student_detail?.email, phone: r.student_detail?.phone } })
        const course = (r.course_detail?.name ?? '').toLowerCase().includes(ql) ? 60 : 0
        return { r, score: Math.max(person, course) }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => (q ? b.score - a.score : 0) || b.r.id - a.r.id)
      .map((x) => x.r)
  }, [all, search, card])

  const lm = useLoadMore(filtered.length)
  const rows = filtered.slice(0, lm.visible)

  const cards: { key: Card; label: string; value: string | number; sub?: string; tone: string }[] = [
    { key: 'all', label: 'All renewals', value: all.length, tone: 'text-slate-900' },
    { key: 'paid', label: 'Paid', value: stats.paid.length, sub: `${money(stats.collected)} collected`, tone: 'text-green-600' },
    { key: 'month', label: 'Collected this month', value: money(stats.monthAmount), sub: `${stats.month.length} renewals`, tone: 'text-blue-600' },
    { key: 'pending', label: 'Still pending', value: stats.pending.length, tone: 'text-amber-600' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title="Renewal History" subtitle="All renewals and their payments" />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => { setCard(c.key); lm.reset() }}
            className={`rounded-xl border p-4 text-left shadow-sm transition ${
              card === c.key ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="text-sm text-slate-600">{c.label}</div>
            <div className={`mt-1 text-2xl font-semibold ${c.tone}`}>{c.value}</div>
            {c.sub && <div className="text-xs text-slate-500">{c.sub}</div>}
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-white p-4 shadow-sm">
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); lm.reset() }}
          placeholder="Search student name, mobile, email or course..."
          className="w-full rounded border p-2 md:w-96"
        />
      </div>

      <RenewalTable
        mode="history"
        data={rows}
        loading={isLoading}
        onOpen={(r) => navigate(`/admissions/${r.admission_id}/show`)}
      />

      {lm.hasMore && (
        <div ref={lm.sentinel} className="flex justify-center">
          <Button onClick={lm.more}>Load more ({lm.remaining} remaining)</Button>
        </div>
      )}
    </div>
  )
}

export default RenewalHistoryPage
