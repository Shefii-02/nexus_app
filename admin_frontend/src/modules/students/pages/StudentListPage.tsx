import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import StudentTable from '../components/StudentTable'
import { useDeleteStudent, useStudents } from '../studentHooks'
import { useAppSelector } from '../../../store/hooks'
import PageHeader from '../../../components/PageHeader'
import ConfirmModal from '../../../components/ConfirmModal'
import Button from '../../../components/Button'
import type { Student } from '../studentService'
import { searchScore } from '../../../utils/personSearch'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'

const PER_PAGE = 20

const StudentListPage = () => {
  const navigate = useNavigate()
  const user = useAppSelector((state) => state.auth.user)

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [visible, setVisible] = useState(PER_PAGE)
  const [card, setCard] = useState<'all' | 'active' | 'enrolled'>('all')
  const [confirmId, setConfirmId] = useState<number | null>(null)

  const { data, isLoading, error } = useStudents({ per_page: 1500 })
  const deleteStudent = useDeleteStudent()

  const isActive = (st: Student) => (st.status || st.user?.status) === 'active'
  const isEnrolled = (st: Student) => (st.enrolled_count ?? 0) > 0

  const counts = useMemo(() => {
    const all = data?.data || []
    return {
      all: all.length,
      active: all.filter(isActive).length,
      enrolled: all.filter(isEnrolled).length,
    }
  }, [data])

  const filtered = useMemo(() => {
    const q = search.trim()
    return (data?.data || [])
      .filter((st) => card === 'all' || (card === 'active' ? isActive(st) : isEnrolled(st)))
      .filter((st) => !status || st.status === status || st.user?.status === status)
      .map((st) => ({ st, score: searchScore(q, st) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => (q ? b.score - a.score : 0) || b.st.id - a.st.id)
      .map((x) => x.st)
  }, [data, search, status, card])

  const students = filtered.slice(0, visible)

  const handleEdit = (id: number) => {
    navigate(`/students/${id}/edit`)
  }

  const handleDelete = (id: number) => {
    setConfirmId(id)
  }

  return (
    <div className="space-y-6">

      {/* HEADER */}
      <PageHeader
        title="Students"
        subtitle="Manage student registrations and contact details"
        actions={
          user?.acc_type === 'admin' && (
            <button
              onClick={() => navigate('/students/create')}
              className="bg-black text-white px-4 py-2 rounded"
            >
              + Create Student
            </button>
          )
        }
      />

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {([
          ['all', 'Total Students', counts.all],
          ['active', 'Active Students', counts.active],
          ['enrolled', 'Students with Courses', counts.enrolled],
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
        <div className=" p-4 rounded-xl shadow-sm">
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setVisible(PER_PAGE) }}
            placeholder="Search name, mobile or email..."
            className="w-full md:w-80 border p-2 rounded"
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





      {/* ERROR */}
      {
        error && (
          <div className="bg-red-50 text-red-600 p-4 rounded">
            Failed to load students
          </div>
        )
      }

      {/* TABLE */}
      <StudentTable
        students={students}
        loading={isLoading}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onView={(id) => navigate(`/students/${id}`)}
      />

      {visible < filtered.length && (
        <div className="flex justify-center">
          <Button onClick={() => setVisible((v) => v + PER_PAGE)}>
            Load more ({filtered.length - visible} remaining)
          </Button>
        </div>
      )}

      {/* DELETE CONFIRM */}
      <ConfirmModal
        open={confirmId !== null}
        title="Delete Student?"
        message="This action cannot be undone"
        confirmText="Delete"
        onCancel={() => setConfirmId(null)}
        onConfirm={() =>
          confirmId &&
          handleMutationWithToast({
            action: () => deleteStudent.mutateAsync(confirmId),
            successMessage: 'Student deleted successfully',
            navigate,
            redirect: '/students',
            onSuccess: () => setConfirmId(null),
          })
        }
      />
    </div >
  )
}

export default StudentListPage