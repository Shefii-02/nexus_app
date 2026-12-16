import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import dayjs from 'dayjs'
import { MoreVertical } from 'lucide-react'
import PageHeader from '../../../components/PageHeader'
import Button from '../../../components/Button'
import Dropdown from '../../../components/Dropdown'
import ConfirmModal from '../../../components/ConfirmModal'
import StatCards, { type StatCardDef } from '../../../components/StatCards'
import { useLoadMore } from '../../../hooks/useLoadMore'
import { formatDate } from '../../../utils/dateTime'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'
import { useAnnouncements, useDeleteAnnouncement } from '../announcementHooks'

type Phase = 'live' | 'scheduled' | 'expired' | 'inactive'
type Card = 'all' | Phase | 'urgent'

const phaseOf = (a: any): Phase => {
  if (a.status !== 'active') return 'inactive'
  const today = dayjs().startOf('day')
  if (a.end_date && dayjs(a.end_date).endOf('day').isBefore(dayjs())) return 'expired'
  if (a.start_date && dayjs(a.start_date).startOf('day').isAfter(today)) return 'scheduled'
  return 'live'
}

const PHASE_STYLE: Record<Phase, string> = {
  live: 'bg-green-100 text-green-700',
  scheduled: 'bg-blue-100 text-blue-700',
  expired: 'bg-gray-200 text-gray-600',
  inactive: 'bg-red-100 text-red-700',
}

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

const whenLabel = (a: any, phase: Phase) => {
  if (phase === 'scheduled') return `Starts ${dayjs(a.start_date).fromNow()}`
  if (phase === 'live' && a.end_date) {
    const d = dayjs(a.end_date).endOf('day').diff(dayjs(), 'day')
    return d <= 0 ? 'Ends today' : `Ends in ${d} day${d === 1 ? '' : 's'}`
  }
  if (phase === 'expired') return `Ended ${formatDate(a.end_date)}`
  return ''
}

const AnnouncementListPage = () => {
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [card, setCard] = useState<Card>('all')
  const [target, setTarget] = useState('')
  const [priority, setPriority] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [confirmId, setConfirmId] = useState<number | null>(null)

  const { data, isLoading } = useAnnouncements({ per_page: 2000 })
  const deleteAnnouncement = useDeleteAnnouncement()

  const all: any[] = data?.data || []

  const counts = useMemo(() => {
    const c: Record<Phase, number> = { live: 0, scheduled: 0, expired: 0, inactive: 0 }
    all.forEach((a) => { c[phaseOf(a)]++ })
    return { ...c, urgent: all.filter((a) => ['urgent', 'high'].includes(a.priority) && phaseOf(a) === 'live').length }
  }, [all])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return all
      .filter((a) => card === 'all' || (card === 'urgent' ? ['urgent', 'high'].includes(a.priority) && phaseOf(a) === 'live' : phaseOf(a) === card))
      .filter((a) => !target || a.target_type === target)
      .filter((a) => !priority || a.priority === priority)
      // an announcement matches the date range if its run overlaps it
      .filter((a) => !from || !a.end_date || !dayjs(a.end_date).endOf('day').isBefore(dayjs(from).startOf('day')))
      .filter((a) => !to || !a.start_date || !dayjs(a.start_date).startOf('day').isAfter(dayjs(to).endOf('day')))
      .filter((a) => !q || `${a.title} ${a.content}`.toLowerCase().includes(q))
      .sort((a, b) => b.id - a.id)
  }, [all, card, target, priority, from, to, search])

  const lm = useLoadMore(filtered.length, 12)
  const rows = filtered.slice(0, lm.visible)

  const cards: StatCardDef<Card>[] = [
    { key: 'all', label: 'All announcements', value: all.length },
    { key: 'live', label: 'Live now', value: counts.live, tone: 'text-green-600' },
    { key: 'scheduled', label: 'Scheduled', value: counts.scheduled, tone: 'text-blue-600' },
    { key: 'expired', label: 'Expired', value: counts.expired, tone: 'text-slate-500' },
    { key: 'urgent', label: 'High priority live', value: counts.urgent, tone: 'text-red-600' },
  ]

  const filtersOn = !!(search || target || priority || from || to || card !== 'all')

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements"
        subtitle="Manage announcements"
        actions={<Button onClick={() => navigate('/announcements/create')}>+ Create Announcement</Button>}
      />

      <StatCards cards={cards} active={card} onSelect={(k) => { setCard(k); lm.reset() }} className="grid-cols-2 lg:grid-cols-5" />

      <div className="space-y-3 rounded-xl bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); lm.reset() }}
            placeholder="Search title or content..."
            className="rounded border p-2 lg:col-span-2"
          />
          <select value={target} onChange={(e) => { setTarget(e.target.value); lm.reset() }} className="rounded border p-2 capitalize">
            <option value="">All audiences</option>
            <option value="all">Everyone</option>
            <option value="students">Students</option>
            <option value="teachers">Teachers</option>
            <option value="staff">Staff</option>
          </select>
          <select value={priority} onChange={(e) => { setPriority(e.target.value); lm.reset() }} className="rounded border p-2 capitalize">
            <option value="">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <div className="flex gap-2">
            <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); lm.reset() }} className="w-full rounded border p-2" title="Running from" />
            <input type="date" value={to} onChange={(e) => { setTo(e.target.value); lm.reset() }} className="w-full rounded border p-2" title="Running until" />
          </div>
        </div>
        {filtersOn && (
          <button
            type="button"
            className="text-sm text-blue-600 hover:underline"
            onClick={() => { setSearch(''); setTarget(''); setPriority(''); setFrom(''); setTo(''); setCard('all'); lm.reset() }}
          >
            Clear filters ({filtered.length} of {all.length} shown)
          </button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading announcements...</p>
      ) : rows.length === 0 ? (
        <div className="rounded-xl bg-white p-10 text-center text-slate-400 shadow-sm">No announcements found</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((a) => {
            const phase = phaseOf(a)
            const note = whenLabel(a, phase)
            return (
              <div key={a.id} className="group relative flex overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
                <span className={`w-1.5 shrink-0 ${PRIORITY_BAR[a.priority] ?? 'bg-slate-300'}`} />

                <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
                  <div className="flex items-start gap-3">
                    {a.thumbnail && <img src={a.thumbnail} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />}
                    <button type="button" onClick={() => navigate(`/announcements/${a.id}`)} className="min-w-0 flex-1 text-left">
                      <h3 className="truncate font-semibold text-slate-900 hover:underline">{a.title}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-500">{a.content}</p>
                    </button>

                    <Dropdown
                      trigger={<button className="rounded p-1.5 hover:bg-gray-100"><MoreVertical size={18} /></button>}
                      items={[
                        { label: 'View', onClick: () => navigate(`/announcements/${a.id}`) },
                        { label: 'Edit', onClick: () => navigate(`/announcements/${a.id}/edit`) },
                        { label: 'Delete', danger: true, onClick: () => setConfirmId(a.id) },
                      ]}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`rounded-full px-2 py-0.5 font-medium capitalize ${PHASE_STYLE[phase]}`}>{phase === 'live' ? 'Live' : phase}</span>
                    <span className={`rounded-full px-2 py-0.5 font-medium capitalize ${PRIORITY_CHIP[a.priority] ?? PRIORITY_CHIP.low}`}>{a.priority}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 capitalize text-slate-600">
                      {a.target_type === 'all' ? 'Everyone' : a.target_type}
                    </span>
                  </div>

                  <div className="mt-auto flex items-center justify-between text-xs text-slate-500">
                    <span>{formatDate(a.start_date)} → {formatDate(a.end_date)}</span>
                    {note && <span className="font-medium">{note}</span>}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {lm.hasMore && (
        <div ref={lm.sentinel} className="flex justify-center">
          <Button onClick={lm.more}>Load more ({lm.remaining} remaining)</Button>
        </div>
      )}

      <ConfirmModal
        open={confirmId !== null}
        title="Delete Announcement?"
        message="This action cannot be undone."
        confirmText="Delete"
        onCancel={() => setConfirmId(null)}
        onConfirm={() =>
          handleMutationWithToast({
            action: () => deleteAnnouncement.mutateAsync(confirmId as number),
            loadingMessage: 'Deleting announcement...',
            successMessage: 'Announcement deleted',
            onSuccess: () => setConfirmId(null),
          })
        }
      />
    </div>
  )
}

export default AnnouncementListPage
