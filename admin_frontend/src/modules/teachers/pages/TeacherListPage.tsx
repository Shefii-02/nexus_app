import { useNavigate } from 'react-router-dom'
import TeacherTable from '../components/TeacherTable'
import { useTeachers, useDeleteTeacher } from '../teacherHooks'
import type { Teacher } from '../teacherService'
import { searchScore } from '../../../utils/personSearch'
import PageHeader from '../../../components/PageHeader'
import Button from '../../../components/Button'
import { useMemo, useState } from 'react'
import { useAppSelector } from '../../../store/hooks'

const PER_PAGE = 20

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