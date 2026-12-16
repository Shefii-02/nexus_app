import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import PageHeader from '../../../components/PageHeader'
import ConfirmModal from '../../../components/ConfirmModal'

import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'

import { useAllCourses, useDeleteCourse } from '../courseHooks'
import Button from '../../../components/Button'

import CourseCard from '../components/CourseCard'
import CourseListItem from '../components/CourseListItem'
import CourseViewToggle from '../components/CourseViewToggle'
import CourseTeacherDrawer from '../components/CourseTeacherDrawer'
import CourseStudentDrawer from '../components/CourseStudentDrawer'
import CourseConversationDrawer from '../components/CourseConversationDrawer'

const PER_PAGE = 12

const CourseListPage = () => {
  const navigate = useNavigate()

  const [view, setView] = useState<'grid' | 'list'>(
    'grid'
  )

  const [search, setSearch] = useState('')
  const [mode, setMode] = useState('')
  const [status, setStatus] = useState('')

  const [confirmId, setConfirmId] =
    useState<number | null>(null)


  const [drawerType, setDrawerType] = useState<
    'teachers' | 'students' | 'conversation' | null
  >(null)

  const [selectedCourse, setSelectedCourse] =
    useState<any>(null)


  const deleteCourse = useDeleteCourse()

  const [visible, setVisible] = useState(PER_PAGE)
  const [card, setCard] = useState<'all' | 'active' | 'inactive' | 'enrolled'>('all')

  const { data, isLoading } = useAllCourses()

  const counts = useMemo(() => {
    const all = data || []
    return {
      all: all.length,
      active: all.filter((c) => c.status === 'active').length,
      inactive: all.filter((c) => c.status !== 'active').length,
      enrolled: all.filter((c) => (c.students_count ?? 0) > 0).length,
    }
  }, [data])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data || [])
      .filter((c) => {
        if (card === 'active') return c.status === 'active'
        if (card === 'inactive') return c.status !== 'active'
        if (card === 'enrolled') return (c.students_count ?? 0) > 0
        return true
      })
      .filter((c) => !mode || c.class_type === mode)
      .filter((c) => !status || c.status === status)
      .filter(
        (c) =>
          !q ||
          c.name?.toLowerCase().includes(q) ||
          c.code?.toLowerCase().includes(q) ||
          c.teacher?.name?.toLowerCase().includes(q)
      )
      .sort((a, b) => b.id - a.id)
  }, [data, search, mode, status, card])

  const courses = filtered.slice(0, visible)

  return (<div className="space-y-6">
    <PageHeader
      title="Courses"
      subtitle="Manage Courses"
      actions={
        <button
          onClick={() =>
            navigate('/courses/create')
          }
          className="bg-black text-white px-4 py-2 rounded"
        >
          + Create Course </button>
      }
    />


    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {([
        ['all', 'Total Courses', counts.all],
        ['active', 'Active Courses', counts.active],
        ['inactive', 'Inactive / Draft', counts.inactive],
        ['enrolled', 'With Students', counts.enrolled],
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

    <div className="bg-white p-4 rounded-xl shadow-sm">
      <div className="grid md:grid-cols-4 gap-3">
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setVisible(PER_PAGE) }}
          placeholder="Search course, code or teacher..."
          className="border p-2 rounded"
        />

        <select
          value={mode}
          onChange={(e) => { setMode(e.target.value); setVisible(PER_PAGE) }
          }
          className="border p-2 rounded"
        >
          <option value="">
            All Modes
          </option>

          <option value="online">
            Online
          </option>

          <option value="offline">
            Offline
          </option>

          <option value="hybrid">
            Hybrid
          </option>
        </select>

        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setVisible(PER_PAGE) }
          }
          className="border p-2 rounded"
        >
          <option value="">
            All Status
          </option>

          <option value="active">
            Active
          </option>

          <option value="inactive">
            Inactive
          </option>

          <option value="draft">
            Draft
          </option>
        </select>

        {/* <CourseViewToggle
          view={view}
          setView={setView}
        /> */}
      </div>
    </div>

    {!isLoading &&
      courses.length === 0 && (
        <div className="text-center py-10 text-gray-500">
          No courses found
        </div>
      )}

    {view === 'grid' ? (
      <div className="grid md:grid-cols-3 gap-6">
        {courses.map((course) => (
          <CourseCard
            key={course.id}
            course={course}
            onDelete={setConfirmId}
            onTeachers={(course: any) => {
              setSelectedCourse(course)
              setDrawerType('teachers')
            }}
            onStudents={(course: any) => {
              setSelectedCourse(course)
              setDrawerType('students')
            }}
            onConversation={(course: any) => {
              setSelectedCourse(course)
              setDrawerType('conversation')
            }}

          />
        ))}
      </div>
    ) : (
      <div className="space-y-3">
        {courses.map((course) => (
          <CourseListItem
            key={course.id}
            course={course}
            onDelete={setConfirmId}
          />
        ))}
      </div>
    )}

    {visible < filtered.length && (
      <div className="flex justify-center">
        <Button onClick={() => setVisible((v) => v + PER_PAGE)}>
          Load more ({filtered.length - visible} remaining)
        </Button>
      </div>
    )}

    <ConfirmModal
      open={confirmId !== null}
      title="Delete Course?"
      message="This action cannot be undone."
      confirmText="Delete"
      onCancel={() =>
        setConfirmId(null)
      }
      onConfirm={() =>
        handleMutationWithToast({
          action: () =>
            deleteCourse.mutateAsync(
              confirmId as number
            ),

          loadingMessage:
            'Deleting course...',

          successMessage:
            'Course deleted successfully',

          onSuccess: () =>
            setConfirmId(null),
        })
      }
    />
    {drawerType === 'teachers' &&
      selectedCourse && (
        <CourseTeacherDrawer
          open
          courseId={selectedCourse.id}
          courseTitle={selectedCourse.name}
          onClose={() => {
            setDrawerType(null)
            setSelectedCourse(null)
          }}
        />
      )}

    {drawerType === 'students' &&
      selectedCourse && (
        <CourseStudentDrawer
          open
          courseId={selectedCourse.id}
          courseTitle={selectedCourse.name}
          onClose={() => {
            setDrawerType(null)
            setSelectedCourse(null)
          }}
        />
      )}

    {drawerType === 'conversation' &&
      selectedCourse && (
        <CourseConversationDrawer
          open
          courseId={selectedCourse.id}
          courseTitle={selectedCourse.name}
          onClose={() => {
            setDrawerType(null)
            setSelectedCourse(null)
          }}
        />
      )}


  </div>


  )
}

export default CourseListPage
