import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '../../../components/PageHeader'
import Button from '../../../components/Button'
import { searchScore } from '../../../utils/personSearch'
import { useLoadMore } from '../../../hooks/useLoadMore'
import { useRenewalDueList } from '../RenewalHooks'
import type { Renewal } from '../RenewalService'
import RenewalTable from './RenewalTable'
import RenewalPaymentDrawer from './RenewalPaymentDrawer'

type Card = 'all' | 'overdue' | 'soon'

const money = (n: number) => `₹${n.toLocaleString('en-IN')}`
const SOON_DAYS = 7

const RenewalDuePage = () => {
  const navigate = useNavigate()
  const { data, isLoading } = useRenewalDueList()

  const [search, setSearch] = useState('')
  const [card, setCard] = useState<Card>('all')
  const [selected, setSelected] = useState<Renewal | null>(null)

  const all = data ?? []

  const stats = useMemo(() => {
    const overdue = all.filter((r) => r.is_overdue)
    const soon = all.filter((r) => !r.is_overdue && (r.days_to_expiry ?? 99) <= SOON_DAYS)
    const sum = (rows: Renewal[]) => rows.reduce((t, r) => t + Number(r.final_amount || 0), 0)
    return { overdue, soon, total: sum(all), overdueAmount: sum(overdue) }
  }, [all])

  const filtered = useMemo(() => {
    const q = search.trim()
    const ql = q.toLowerCase()
    return all
      .filter((r) => {
        if (card === 'overdue') return r.is_overdue
        if (card === 'soon') return !r.is_overdue && (r.days_to_expiry ?? 99) <= SOON_DAYS
        return true
      })
      .map((r) => {
        if (!q) return { r, score: 1 }
        const person = searchScore(q, { user: { name: r.student_detail?.name, email: r.student_detail?.email, phone: r.student_detail?.phone } })
        const course = (r.course_detail?.name ?? '').toLowerCase().includes(ql) ? 60 : 0
        return { r, score: Math.max(person, course) }
      })
      .filter((x) => x.score > 0)
      // most urgent first (already ordered by expiry), best search match first while searching
      .sort((a, b) => (q ? b.score - a.score : 0))
      .map((x) => x.r)
  }, [all, search, card])

  const lm = useLoadMore(filtered.length)
  const rows = filtered.slice(0, lm.visible)

  const cards: { key: Card; label: string; value: string | number; sub?: string; tone: string }[] = [
    { key: 'all', label: 'Pending renewals', value: all.length, sub: money(stats.total), tone: 'text-slate-900' },
    { key: 'overdue', label: 'Overdue', value: stats.overdue.length, sub: money(stats.overdueAmount), tone: 'text-red-600' },
    { key: 'soon', label: `Due in ${SOON_DAYS} days`, value: stats.soon.length, tone: 'text-amber-600' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title="Renewal Due" subtitle="Pending course renewals" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
            {c.sub && <div className="text-xs text-slate-500">{c.sub} to collect</div>}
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
        mode="due"
        data={rows}
        loading={isLoading}
        onPay={setSelected}
        onOpen={(r) => navigate(`/admissions/${r.admission_id}/show`)}
      />

      {lm.hasMore && (
        <div ref={lm.sentinel} className="flex justify-center">
          <Button onClick={lm.more}>Load more ({lm.remaining} remaining)</Button>
        </div>
      )}

      {selected && <RenewalPaymentDrawer open renewal={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}

export default RenewalDuePage
