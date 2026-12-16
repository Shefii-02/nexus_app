import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import PageHeader from '../../../components/PageHeader'
import Button from '../../../components/Button'
import ConfirmModal from '../../../components/ConfirmModal'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'
import { searchScore } from '../../../utils/personSearch'

import { useAddToGroup, useAdmissions, useDeleteAdmission } from '../admissionHooks'
import AdmissionTable from '../components/AdmissionTable'
import { effectiveStatus, isExpiringSoon } from '../admissionStatus'

const PER_PAGE = 20

type Card = 'all' | 'active' | 'expiring' | 'expired'

const STATUS_OPTIONS = ['active', 'expired', 'completed', 'cancelled']

const AdmissionListPage = () => {
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [card, setCard] = useState<Card>('all')
  const [visible, setVisible] = useState(PER_PAGE)
  const [confirmId, setConfirmId] = useState<number | null>(null)

  // load everything once; search, filters and paging happen here
  const { data, isLoading } = useAdmissions({ per_page: 2000 })
  const remove = useDeleteAdmission()
  const addToGroup = useAddToGroup()
  const [addingId, setAddingId] = useState<number | null>(null)

  const all: any[] = data?.data || []

  const counts = useMemo(
    () => ({
      all: all.length,
      active: all.filter((a) => effectiveStatus(a) === 'active').length,
      expiring: all.filter(isExpiringSoon).length,
      expired: all.filter((a) => effectiveStatus(a) === 'expired').length,
    }),
    [all]
  )

  const filtered = useMemo(() => {
    const q = search.trim()
    const ql = q.toLowerCase()

    return all
      .filter((a) => {
        if (card === 'active') return effectiveStatus(a) === 'active'
        if (card === 'expiring') return isExpiringSoon(a)
        if (card === 'expired') return effectiveStatus(a) === 'expired'
        return true
      })
      .filter((a) => !status || effectiveStatus(a) === status)
      .map((a) => {
        if (!q) return { a, score: 1 }
        const person = searchScore(q, {
          user: {
            name: a.student?.name ?? a.student_name,
            email: a.student?.email,
            phone: a.student?.phone ?? a.phone,
          },
        })
        const course = (a.course?.name ?? a.course_name ?? '').toLowerCase().includes(ql) ? 60 : 0
        return { a, score: Math.max(person, course) }
      })
      .filter((x) => x.score > 0)
      .sort((x, y) => (q ? y.score - x.score : 0) || y.a.id - x.a.id)
      .map((x) => x.a)
  }, [all, search, status, card])

  const rows = filtered.slice(0, visible)
  const hasMore = visible < filtered.length

  // load the next batch when the bottom of the list scrolls into view
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasMore) return
    const io = new IntersectionObserver(
      (entries) => entries[0].isIntersecting && setVisible((v) => v + PER_PAGE),
      { rootMargin: '200px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [hasMore, visible])

  const reset = () => setVisible(PER_PAGE)

  const cards: { key: Card; label: string; count: number; tone: string }[] = [
    { key: 'all', label: 'Total Admissions', count: counts.all, tone: '' },
    { key: 'active', label: 'Active', count: counts.active, tone: 'text-green-600' },
    { key: 'expiring', label: 'Expiring in 7 days', count: counts.expiring, tone: 'text-amber-600' },
    { key: 'expired', label: 'Expired', count: counts.expired, tone: 'text-red-600' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admissions"
        subtitle="Manage admissions"
        actions={<Button onClick={() => navigate('/admissions/create')}>+ New Admission</Button>}
      />

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => { setCard(c.key); reset() }}
            className={`rounded-xl border p-4 text-left shadow-sm transition ${
              card === c.key
                ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="text-sm text-slate-600">{c.label}</div>
            <div className={`mt-1 text-2xl font-semibold ${c.tone || 'text-slate-900'}`}>{c.count}</div>
          </button>
        ))}
      </div>

      {/* SEARCH + STATUS */}
      <div className="grid gap-3 rounded-xl bg-white p-4 shadow-sm md:grid-cols-3">
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); reset() }}
          placeholder="Search student name, mobile, email or course..."
          className="w-full rounded border p-2 md:col-span-2"
        />

        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); reset() }}
          className="w-full rounded border p-2"
        >
          <option value="">All Status</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s} className="capitalize">
              {s}
            </option>
          ))}
        </select>
      </div>

      <AdmissionTable
        data={rows}
        loading={isLoading}
        onView={(id) => navigate(`/admissions/${id}/show`)}
        onEdit={(id) => navigate(`/admissions/${id}/edit`)}
        onDelete={setConfirmId}
        addingId={addingId}
        onAddToGroup={(id) => {
          setAddingId(id)
          handleMutationWithToast({
            action: () => addToGroup.mutateAsync(id),
            loadingMessage: 'Adding to group...',
            successMessage: 'Student added to group',
            onSuccess: () => setAddingId(null),
          }).finally(() => setAddingId(null))
        }}
      />

      {/* SCROLL / LOAD MORE */}
      {hasMore && (
        <div ref={sentinel} className="flex justify-center">
          <Button onClick={() => setVisible((v) => v + PER_PAGE)}>
            Load more ({filtered.length - visible} remaining)
          </Button>
        </div>
      )}
      {!isLoading && !hasMore && filtered.length > 0 && (
        <p className="text-center text-sm text-gray-400">
          Showing all {filtered.length} admission{filtered.length === 1 ? '' : 's'}
        </p>
      )}

      <ConfirmModal
        open={confirmId !== null}
        title="Delete Admission?"
        message="This action cannot be undone."
        confirmText="Delete"
        onCancel={() => setConfirmId(null)}
        onConfirm={() =>
          handleMutationWithToast({
            action: () => remove.mutateAsync(confirmId as number),
            loadingMessage: 'Deleting admission...',
            successMessage: 'Admission deleted',
            onSuccess: () => setConfirmId(null),
          })
        }
      />
    </div>
  )
}

export default AdmissionListPage
