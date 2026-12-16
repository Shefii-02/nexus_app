import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import dayjs from 'dayjs'
import PageHeader from '../../../components/PageHeader'
import Button from '../../../components/Button'
import StatCards, { type StatCardDef } from '../../../components/StatCards'
import { useLoadMore } from '../../../hooks/useLoadMore'
import { formatDateTime } from '../../../utils/dateTime'
import { useNotifications } from '../notificationHooks'

type Card = 'all' | 'scheduled' | 'sent' | 'important'

const PRIORITY_BAR: Record<string, string> = {
  urgent: 'bg-red-500',
  high: 'bg-orange-500',
  medium: 'bg-yellow-400',
  low: 'bg-slate-300',
}

const PRIORITY_CHIP: Record<string, string> = {
  urgent: 'bg-red-100 text-red-700',
  high: 'bg-orange-100 text-orange-700',
  medium: 'bg-yellow-100 text-yellow-700',
  low: 'bg-slate-100 text-slate-600',
}

const isScheduled = (n: any) => !!n.scheduled_at && dayjs(n.scheduled_at).isAfter(dayjs())
const isImportant = (n: any) => ['urgent', 'high'].includes(n.priority)

const NotificationsPage = () => {
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [card, setCard] = useState<Card>('all')
  const [type, setType] = useState('')
  const [priority, setPriority] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  // the API pages by 15 by default; load everything and page here
  const { data, isLoading, error } = useNotifications({ per_page: 2000 })
  const all: any[] = data?.data || []

  const types = useMemo(() => Array.from(new Set(all.map((n) => n.type).filter(Boolean))).sort() as string[], [all])

  const stats = useMemo(() => {
    const scheduled = all.filter(isScheduled)
    return {
      scheduled: scheduled.length,
      sent: all.length - scheduled.length,
      important: all.filter(isImportant).length,
      receivers: all.reduce((t, n) => t + (Number(n.total_receivers) || 0), 0),
    }
  }, [all])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return all
      .filter((n) => {
        if (card === 'scheduled') return isScheduled(n)
        if (card === 'sent') return !isScheduled(n)
        if (card === 'important') return isImportant(n)
        return true
      })
      .filter((n) => !type || n.type === type)
      .filter((n) => !priority || n.priority === priority)
      .filter((n) => !from || !dayjs(n.created_at).isBefore(dayjs(from).startOf('day')))
      .filter((n) => !to || !dayjs(n.created_at).isAfter(dayjs(to).endOf('day')))
      .filter((n) => !q || `${n.title} ${n.message} ${n.created_by ?? ''}`.toLowerCase().includes(q))
      .sort((a, b) => b.id - a.id)
  }, [all, card, type, priority, from, to, search])

  const lm = useLoadMore(filtered.length, 15)
  const rows = filtered.slice(0, lm.visible)

  const cards: StatCardDef<Card>[] = [
    { key: 'all', label: 'Total notifications', value: all.length, sub: `${stats.receivers.toLocaleString('en-IN')} receivers in total` },
    { key: 'sent', label: 'Sent', value: stats.sent, tone: 'text-green-600' },
    { key: 'scheduled', label: 'Scheduled', value: stats.scheduled, tone: 'text-blue-600' },
    { key: 'important', label: 'High priority', value: stats.important, tone: 'text-red-600' },
  ]

  const filtersOn = !!(search || type || priority || from || to || card !== 'all')

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Push notifications sent to students, teachers and staff"
        actions={<Button onClick={() => navigate('/notifications/create')}>+ New notification</Button>}
      />

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Unable to load notifications.</div>
      )}

      <StatCards cards={cards} active={card} onSelect={(k) => { setCard(k); lm.reset() }} />

      <div className="space-y-3 rounded-xl bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); lm.reset() }}
            placeholder="Search title, message or sender..."
            className="rounded border p-2 lg:col-span-2"
          />
          <select value={type} onChange={(e) => { setType(e.target.value); lm.reset() }} className="rounded border p-2 capitalize">
            <option value="">All types</option>
            {types.map((t) => (
              <option key={t} value={t}>{t.replace('_', ' ')}</option>
            ))}
          </select>
          <select value={priority} onChange={(e) => { setPriority(e.target.value); lm.reset() }} className="rounded border p-2 capitalize">
            <option value="">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <div className="flex gap-2">
            <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); lm.reset() }} className="w-full rounded border p-2" title="Created from" />
            <input type="date" value={to} onChange={(e) => { setTo(e.target.value); lm.reset() }} className="w-full rounded border p-2" title="Created until" />
          </div>
        </div>
        {filtersOn && (
          <button
            type="button"
            className="text-sm text-blue-600 hover:underline"
            onClick={() => { setSearch(''); setType(''); setPriority(''); setFrom(''); setTo(''); setCard('all'); lm.reset() }}
          >
            Clear filters ({filtered.length} of {all.length} shown)
          </button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading notifications...</p>
      ) : rows.length === 0 ? (
        <div className="rounded-xl bg-white p-10 text-center text-slate-400 shadow-sm">No notifications found</div>
      ) : (
        <div className="space-y-3">
          {rows.map((n) => {
            const scheduled = isScheduled(n)
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => navigate(`/notifications/${n.id}`)}
                className="flex w-full overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm transition hover:shadow-md"
              >
                <span className={`w-1.5 shrink-0 ${PRIORITY_BAR[n.priority] ?? 'bg-slate-300'}`} />

                <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 md:flex-row md:items-center md:gap-6">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-semibold text-slate-900">{n.title}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${PRIORITY_CHIP[n.priority] ?? PRIORITY_CHIP.low}`}>
                        {n.priority}
                      </span>
                      {n.type && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs capitalize text-slate-600">{String(n.type).replace('_', ' ')}</span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-500">{n.message}</p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-500 md:flex-col md:items-end">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${scheduled ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                      {scheduled ? `Scheduled · ${formatDateTime(n.scheduled_at)}` : 'Sent'}
                    </span>
                    <span>{Number(n.total_receivers) ? `${Number(n.total_receivers).toLocaleString('en-IN')} receivers` : 'Receivers —'}</span>
                    <span>{dayjs(n.created_at).format('DD MMM YYYY, hh:mm A')}{n.created_by ? ` · ${n.created_by}` : ''}</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {lm.hasMore && (
        <div ref={lm.sentinel} className="flex justify-center">
          <Button onClick={lm.more}>Load more ({lm.remaining} remaining)</Button>
        </div>
      )}
    </div>
  )
}

export default NotificationsPage
