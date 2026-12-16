import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { useCourse, useDeleteCourse } from '../courseHooks'
import { formatDate, formatDateTime } from '../../../utils/dateTime'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'

import PageHeader from '../../../components/PageHeader'
import Button from '../../../components/Button'
import ConfirmModal from '../../../components/ConfirmModal'
import CourseTeacherDrawer from '../components/CourseTeacherDrawer'
import CourseStudentDrawer from '../components/CourseStudentDrawer'
import CourseConversationDrawer from '../components/CourseConversationDrawer'

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'teachers', label: 'Teachers' },
  { key: 'students', label: 'Students' },
  { key: 'classes', label: 'Classes' },
  { key: 'materials', label: 'Materials' },
] as const

type TabKey = (typeof TABS)[number]['key']
type DrawerKey = 'teachers' | 'students' | 'conversation' | null

const statusStyle: Record<string, string> = {
  active: 'bg-green-100 text-green-700',
  inactive: 'bg-slate-100 text-slate-600',
  draft: 'bg-amber-100 text-amber-700',
  archived: 'bg-red-100 text-red-600',
  expired: 'bg-red-100 text-red-600',
  completed: 'bg-blue-100 text-blue-700',
  cancelled: 'bg-red-100 text-red-600',
}

const Badge = ({ value }: { value?: string }) =>
  value ? (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
        statusStyle[value] || 'bg-slate-100 text-slate-600'
      }`}
    >
      {value}
    </span>
  ) : (
    <span>—</span>
  )

const Stat = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="rounded-xl bg-white p-4 shadow-sm">
    <p className="text-xs text-slate-500">{label}</p>
    <p className="mt-1 text-lg font-semibold text-slate-900">{value}</p>
  </div>
)

const Row = ({ label, value }: { label: string; value?: React.ReactNode }) => (
  <div className="flex justify-between gap-4 border-b border-slate-100 py-2 text-sm last:border-0">
    <span className="text-slate-500">{label}</span>
    <span className="text-right font-medium text-slate-900">{value || '—'}</span>
  </div>
)

const Empty = ({ text }: { text: string }) => (
  <p className="py-8 text-center text-sm text-slate-500">{text}</p>
)

const Th = ({ children }: { children: React.ReactNode }) => (
  <th className="py-2 pr-4 font-medium">{children}</th>
)

const money = (n?: number) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`

const CourseViewPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const courseId = Number(id)

  const { data: course, isLoading } = useCourse(courseId)
  const deleteCourse = useDeleteCourse()

  const [tab, setTab] = useState<TabKey>('overview')
  const [drawer, setDrawer] = useState<DrawerKey>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (isLoading) return <div className="p-6">Loading...</div>
  if (!course) return <div className="p-6">Course not found</div>

  const students: any[] = course.students || []
  const classes: any[] = course.classes || []
  const materials: any[] = course.materials || []
  const addonTeachers: any[] = course.addon_teachers || []

  const activeStudents = students.filter((s) => s.status === 'active').length
  const revenue = students.reduce((sum, s) => sum + (s.net_fee || 0), 0)
  const completedClasses = classes.filter((c) => c.status === 'completed').length

  const counts: Partial<Record<TabKey, number>> = {
    teachers: addonTeachers.length + (course.teacher ? 1 : 0),
    students: students.length,
    classes: classes.length,
    materials: materials.length,
  }

  const closeDrawer = () => setDrawer(null)

  return (
    <div className="space-y-6">
      <PageHeader
        title={course.name}
        subtitle={course.code}
        onBack={() => navigate('/courses')}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDrawer('conversation')}>
              Conversation
            </Button>
            <Button variant="secondary" onClick={() => navigate(`/courses/${course.id}/edit`)}>
              Edit
            </Button>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>
              Delete
            </Button>
          </>
        }
      />

      {/* HERO */}
      <div className="relative h-52 overflow-hidden rounded-2xl bg-gradient-to-br from-slate-800 to-slate-600">
        {course.thumbnail && (
          <img src={course.thumbnail} alt="" className="h-full w-full object-cover" />
        )}
        <div className="absolute inset-0 bg-black/50" />
        <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-end justify-between gap-3 text-white">
          <div>
            <h2 className="text-2xl font-semibold">{course.name}</h2>
            <p className="text-sm opacity-80">
              {course.class_type} · {course.duration_days} days
              {course.started_at ? ` · ${formatDate(course.started_at)}` : ''}
              {course.ended_at ? ` – ${formatDate(course.ended_at)}` : ''}
            </p>
          </div>
          <Badge value={course.status} />
        </div>
      </div>

      {/* STATS */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Stat label="Price" value={money(course.net_price)} />
        <Stat label="Students" value={`${activeStudents} / ${students.length}`} />
        <Stat label="Classes" value={`${completedClasses} / ${classes.length}`} />
        <Stat label="Materials" value={materials.length} />
        <Stat label="Teachers" value={counts.teachers} />
        <Stat label="Admission Revenue" value={money(revenue)} />
      </div>

      {/* TABS */}
      <div className="rounded-2xl bg-white shadow-sm">
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-4">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition ${
                tab === t.key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
              {counts[t.key] !== undefined ? ` (${counts[t.key]})` : ''}
            </button>
          ))}
        </div>

        <div className="p-6">
          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <p className="whitespace-pre-line text-sm text-slate-700">
                {course.description || 'No description'}
              </p>

              <div className="grid gap-8 md:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-lg font-semibold">Course Details</h3>
                  <Row label="Code" value={course.code} />
                  <Row label="Mode" value={<span className="capitalize">{course.class_type}</span>} />
                  <Row label="Start" value={course.started_at ? formatDate(course.started_at) : undefined} />
                  <Row label="End" value={course.ended_at ? formatDate(course.ended_at) : undefined} />
                  <Row label="Duration" value={course.duration_days ? `${course.duration_days} days` : undefined} />
                  <Row label="Status" value={<Badge value={course.status} />} />
                </div>
                <div>
                  <h3 className="mb-2 text-lg font-semibold">Fees</h3>
                  <Row label="Actual Price" value={money(course.actual_price)} />
                  <Row label="Net Price" value={money(course.net_price)} />
                  <Row label="Fee Type" value={<span className="capitalize">{course.fee_type}</span>} />
                  <Row label="Coupons" value={course.coupon_available ? 'Available' : 'Not available'} />
                  <Row label="Renewal" value={course.is_renewal ? 'Yes' : 'No'} />
                  <Row label="Created" value={course.created_at ? formatDateTime(course.created_at) : undefined} />
                </div>
              </div>
            </div>
          )}

          {/* TEACHERS */}
          {tab === 'teachers' && (
            <div>
              <div className="mb-4 flex justify-end">
                <Button variant="secondary" onClick={() => setDrawer('teachers')}>
                  Manage Addon Teachers
                </Button>
              </div>
              {!course.teacher && addonTeachers.length === 0 ? (
                <Empty text="No teachers assigned" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="text-left text-slate-500">
                      <tr>
                        <Th>Name</Th>
                        <Th>Email</Th>
                        <Th>Phone</Th>
                        <Th>Role</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {course.teacher && (
                        <tr
                          className="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
                          onClick={() => navigate(`/teachers/${course.teacher.id}`)}
                        >
                          <td className="py-2 pr-4 font-medium">{course.teacher.name}</td>
                          <td className="py-2 pr-4">{course.teacher.email || '—'}</td>
                          <td className="py-2 pr-4">—</td>
                          <td className="py-2 pr-4">Main teacher</td>
                        </tr>
                      )}
                      {addonTeachers.map((t) => (
                        <tr
                          key={t.id}
                          className="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
                          onClick={() => navigate(`/teachers/${t.id}`)}
                        >
                          <td className="py-2 pr-4 font-medium">{t.name}</td>
                          <td className="py-2 pr-4">{t.email || '—'}</td>
                          <td className="py-2 pr-4">{t.phone || '—'}</td>
                          <td className="py-2 pr-4">Added teacher</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* STUDENTS */}
          {tab === 'students' && (
            <div>
              <div className="mb-4 flex justify-end">
                <Button variant="secondary" onClick={() => setDrawer('students')}>
                  Manage Students
                </Button>
              </div>
              {students.length === 0 ? (
                <Empty text="No students enrolled" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="text-left text-slate-500">
                      <tr>
                        <Th>Student</Th>
                        <Th>Phone</Th>
                        <Th>Admitted</Th>
                        <Th>Expires</Th>
                        <Th>Fee</Th>
                        <Th>Status</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((s) => (
                        <tr
                          key={s.admission_id}
                          className="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
                          onClick={() => s.id && navigate(`/students/${s.id}`)}
                        >
                          <td className="py-2 pr-4">
                            <div className="font-medium">{s.name || '—'}</div>
                            <div className="text-xs text-slate-500">{s.email}</div>
                          </td>
                          <td className="py-2 pr-4">{s.phone || '—'}</td>
                          <td className="py-2 pr-4">{formatDate(s.admission_date)}</td>
                          <td className="py-2 pr-4">{formatDate(s.expiry_date)}</td>
                          <td className="py-2 pr-4">{money(s.net_fee)}</td>
                          <td className="py-2 pr-4"><Badge value={s.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* CLASSES */}
          {tab === 'classes' && (
            <div>
              <div className="mb-4 flex justify-end">
                <Button variant="secondary" onClick={() => navigate(`/courses/${course.id}/classes`)}>
                  Manage Classes
                </Button>
              </div>
              {classes.length === 0 ? (
                <Empty text="No classes yet" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="text-left text-slate-500">
                      <tr>
                        <Th>Class</Th>
                        <Th>Teacher</Th>
                        <Th>Scheduled</Th>
                        <Th>Duration</Th>
                        <Th>Status</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {classes.map((k) => (
                        <tr key={k.id} className="border-t border-slate-100">
                          <td className="py-2 pr-4 font-medium">
                            {k.class_number ? `#${k.class_number} ` : ''}{k.title}
                          </td>
                          <td className="py-2 pr-4">{k.teacher || '—'}</td>
                          <td className="py-2 pr-4">{formatDateTime(k.scheduled_date)}</td>
                          <td className="py-2 pr-4">{k.duration_minutes ? `${k.duration_minutes} min` : '—'}</td>
                          <td className="py-2 pr-4"><Badge value={k.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 text-xs text-slate-400">Showing the latest 100 classes</p>
                </div>
              )}
            </div>
          )}

          {/* MATERIALS */}
          {tab === 'materials' && (
            <div>
              <div className="mb-4 flex justify-end">
                <Button variant="secondary" onClick={() => navigate(`/courses/${course.id}/materials`)}>
                  Manage Materials
                </Button>
              </div>
              {materials.length === 0 ? (
                <Empty text="No materials yet" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="text-left text-slate-500">
                      <tr>
                        <Th>Title</Th>
                        <Th>Type</Th>
                        <Th>Status</Th>
                        <Th>File</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {materials.map((m) => (
                        <tr key={m.id} className="border-t border-slate-100">
                          <td className="py-2 pr-4 font-medium">{m.title}</td>
                          <td className="py-2 pr-4 capitalize">{m.material_type || '—'}</td>
                          <td className="py-2 pr-4"><Badge value={m.status} /></td>
                          <td className="py-2 pr-4">
                            {m.file_url ? (
                              <a
                                href={m.file_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-blue-600 hover:underline"
                              >
                                Open
                              </a>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* DRAWERS */}
      {drawer === 'teachers' && (
        <CourseTeacherDrawer open courseId={course.id} courseTitle={course.name} onClose={closeDrawer} />
      )}
      {drawer === 'students' && (
        <CourseStudentDrawer open courseId={course.id} courseTitle={course.name} onClose={closeDrawer} />
      )}
      {drawer === 'conversation' && (
        <CourseConversationDrawer open courseId={course.id} courseTitle={course.name} onClose={closeDrawer} />
      )}

      <ConfirmModal
        open={confirmOpen}
        title="Delete Course?"
        message="This action cannot be undone."
        confirmText="Delete"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() =>
          handleMutationWithToast({
            action: () => deleteCourse.mutateAsync(courseId),
            loadingMessage: 'Deleting course...',
            successMessage: 'Course deleted successfully',
            redirect: '/courses',
            navigate,
            onSuccess: () => setConfirmOpen(false),
          })
        }
      />
    </div>
  )
}

export default CourseViewPage
