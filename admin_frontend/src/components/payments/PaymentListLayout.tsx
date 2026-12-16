import { useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { MoreVertical } from 'lucide-react'
import PageHeader from '../PageHeader'
import Button from '../Button'
import Dropdown from '../Dropdown'
import ConfirmModal from '../ConfirmModal'
import { formatDate } from '../../utils/dateTime'
import { searchScore } from '../../utils/personSearch'
import { useLoadMore } from '../../hooks/useLoadMore'
import { isReleased, money, type NormPayment } from './types'

type Card = 'all' | 'pending' | 'released' | 'month'

interface Props {
  title: string
  subtitle: string
  personLabel: string
  createLabel: string
  items: NormPayment[]
  loading: boolean
  onCreate: () => void
  onView: (id: number) => void
  onEdit: (id: number) => void
  /** resolves when the delete finished */
  onDelete: (id: number) => void
}

const sum = (rows: NormPayment[]) => rows.reduce((t, r) => t + r.net, 0)

const StatusBadge = ({ status }: { status: string }) => (
  <span
    className={`rounded-full px-2 py-1 text-xs font-medium capitalize ${
      status === 'released' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
    }`}
  >
    {status}
  </span>
)

const PaymentListLayout = ({
  title, subtitle, personLabel, createLabel, items, loading, onCreate, onView, onEdit, onDelete,
}: Props) => {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [method, setMethod] = useState('')
  const [month, setMonth] = useState('')
  const [card, setCard] = useState<Card>('all')
  const [confirmId, setConfirmId] = useState<number | null>(null)

  const thisMonth = dayjs().format('YYYY-MM')

  const stats = useMemo(() => {
    const pending = items.filter((p) => !isReleased(p))
    const released = items.filter(isReleased)
    const month = released.filter((p) => p.monthKey === thisMonth)
    return { pending, released, month }
  }, [items, thisMonth])

  const methods = useMemo(
    () => Array.from(new Set(items.map((p) => p.method).filter(Boolean) as string[])).sort(),
    [items]
  )

  const filtered = useMemo(() => {
    const q = search.trim()
    const ql = q.toLowerCase()
    return items
      .filter((p) => {
        if (card === 'pending') return !isReleased(p)
        if (card === 'released') return isReleased(p)
        if (card === 'month') return isReleased(p) && p.monthKey === thisMonth
        return true
      })
      .filter((p) => !status || p.status === status)
      .filter((p) => !method || p.method === method)
      .filter((p) => !month || p.monthKey === month)
      .map((p) => {
        if (!q) return { p, score: 1 }
        const person = searchScore(q, { user: { name: p.person.name, email: p.person.email, phone: p.person.phone } })
        const ref = [p.reference, p.transactionNo].some((v) => v?.toLowerCase().includes(ql)) ? 60 : 0
        return { p, score: Math.max(person, ref) }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => (q ? b.score - a.score : 0) || b.p.id - a.p.id)
      .map((x) => x.p)
  }, [items, search, status, method, month, card, thisMonth])

  const lm = useLoadMore(filtered.length)
  const rows = filtered.slice(0, lm.visible)

  const filtersOn = !!(status || method || month || search)

  const cards: { key: Card; label: string; value: string | number; sub: string; tone: string }[] = [
    { key: 'all', label: 'Total payments', value: items.length, sub: `${money(sum(items))} in total`, tone: 'text-slate-900' },
    { key: 'pending', label: 'Pending', value: stats.pending.length, sub: `${money(sum(stats.pending))} to release`, tone: 'text-amber-600' },
    { key: 'released', label: 'Released', value: stats.released.length, sub: `${money(sum(stats.released))} paid out`, tone: 'text-green-600' },
    { key: 'month', label: 'Paid this month', value: money(sum(stats.month)), sub: `${stats.month.length} payments`, tone: 'text-blue-600' },
  ]

  const resetPaging = () => lm.reset()

  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={subtitle} actions={<Button onClick={onCreate}>{createLabel}</Button>} />

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => { setCard(c.key); resetPaging() }}
            className={`rounded-xl border p-4 text-left shadow-sm transition ${
              card === c.key ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="text-sm text-slate-600">{c.label}</div>
            <div className={`mt-1 text-2xl font-semibold ${c.tone}`}>{c.value}</div>
            <div className="text-xs text-slate-500">{c.sub}</div>
          </button>
        ))}
      </div>

      {/* SEARCH + FILTERS */}
      <div className="grid gap-3 rounded-xl bg-white p-4 shadow-sm md:grid-cols-5">
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); resetPaging() }}
          placeholder={`Search ${personLabel.toLowerCase()} name, mobile, email or reference...`}
          className="w-full rounded border p-2 md:col-span-2"
        />
        <select value={status} onChange={(e) => { setStatus(e.target.value); resetPaging() }} className="rounded border p-2">
          <option value="">All status</option>
          <option value="pending">Pending</option>
          <option value="released">Released</option>
        </select>
        <select value={method} onChange={(e) => { setMethod(e.target.value); resetPaging() }} className="rounded border p-2 capitalize">
          <option value="">All methods</option>
          {methods.map((m) => (
            <option key={m} value={m}>{m.replace('_', ' ')}</option>
          ))}
        </select>
        <input
          type="month"
          value={month}
          onChange={(e) => { setMonth(e.target.value); resetPaging() }}
          className="rounded border p-2"
          title="Filter by month"
        />
        {filtersOn && (
          <button
            type="button"
            className="text-left text-sm text-blue-600 hover:underline md:col-span-5"
            onClick={() => { setSearch(''); setStatus(''); setMethod(''); setMonth(''); setCard('all'); resetPaging() }}
          >
            Clear filters ({filtered.length} of {items.length} shown)
          </button>
        )}
      </div>

      {/* TABLE */}
      <div className="overflow-visible rounded-xl border bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="p-3 text-left">{personLabel}</th>
                <th className="p-3 text-left">Period</th>
                <th className="p-3 text-left">Gross</th>
                <th className="p-3 text-left">Deduction</th>
                <th className="p-3 text-left">Net payable</th>
                <th className="p-3 text-left">Paid on</th>
                <th className="p-3 text-left">Method</th>
                <th className="p-3 text-left">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className="p-6 text-center text-gray-400">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={9} className="p-6 text-center text-gray-400">No payment records found</td></tr>
              ) : (
                rows.map((p) => (
                  <tr key={p.id} className="cursor-pointer border-t transition-colors hover:bg-gray-50" onClick={() => onView(p.id)}>
                    <td className="p-3">
                      <div className="font-medium">{p.person.name || '-'}</div>
                      <div className="text-xs text-gray-400">{p.person.phone || p.person.email || '-'}</div>
                    </td>
                    <td className="p-3">{p.periodLabel}</td>
                    <td className="p-3">
                      {money(p.gross)}
                      {p.bonus > 0 && <div className="text-xs text-green-600">+{money(p.bonus)} bonus</div>}
                    </td>
                    <td className="p-3 text-red-500">{p.deduction > 0 ? `-${money(p.deduction)}` : '—'}</td>
                    <td className="p-3 font-medium text-green-600">{money(p.net)}</td>
                    <td className="p-3">{formatDate(p.date)}</td>
                    <td className="p-3 capitalize">{p.method?.replace('_', ' ') || '-'}</td>
                    <td className="p-3"><StatusBadge status={p.status} /></td>
                    <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <Dropdown
                        trigger={<button className="rounded p-2 hover:bg-gray-100"><MoreVertical size={18} /></button>}
                        items={[
                          { label: 'View', onClick: () => onView(p.id) },
                          { label: 'Edit', onClick: () => onEdit(p.id) },
                          { label: 'Delete', danger: true, onClick: () => setConfirmId(p.id) },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {lm.hasMore && (
        <div ref={lm.sentinel} className="flex justify-center">
          <Button onClick={lm.more}>Load more ({lm.remaining} remaining)</Button>
        </div>
      )}

      <ConfirmModal
        open={confirmId !== null}
        title="Delete Payment?"
        message="This action cannot be undone."
        confirmText="Delete"
        onCancel={() => setConfirmId(null)}
        onConfirm={() => {
          if (confirmId !== null) onDelete(confirmId)
          setConfirmId(null)
        }}
      />
    </div>
  )
}

export default PaymentListLayout
