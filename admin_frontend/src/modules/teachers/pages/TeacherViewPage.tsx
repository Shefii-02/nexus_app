import { useParams, useNavigate } from 'react-router-dom'
import { useTeacher, useDeleteTeacher } from '../teacherHooks'
import ConfirmModal from '../../../components/ConfirmModal'
import { useState } from 'react'
import PageHeader from '../../../components/PageHeader'
import Button from '../../../components/Button'
import { formatDateTime, timeAgo } from '../../../utils/dateTime'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'

const TABS = [
    { key: 'overview', label: 'Overview' },
    { key: 'registration', label: 'Registration' },
    { key: 'courses', label: 'Courses' },
    { key: 'classes', label: 'Classes' },
] as const

type TabKey = (typeof TABS)[number]['key']

const Row = ({ label, value }: { label: string; value?: React.ReactNode }) => (
    <div className="flex justify-between gap-4 border-b border-slate-100 py-2 text-sm last:border-0">
        <span className="text-slate-500">{label}</span>
        <span className="text-right font-medium text-slate-900">{value || '—'}</span>
    </div>
)

const Empty = ({ text }: { text: string }) => (
    <p className="py-8 text-center text-sm text-slate-500">{text}</p>
)

const TeacherViewPage = () => {
    const { id } = useParams<{ id: string }>()
    const teacherId = Number(id)
    const navigate = useNavigate()

    const { data, isLoading } = useTeacher(teacherId)
    const deleteTeacher = useDeleteTeacher()

    const [confirmOpen, setConfirmOpen] = useState(false)
    const [tab, setTab] = useState<TabKey>('overview')

    if (isLoading) {
        return <div className="p-6">Loading...</div>
    }

    if (!data) {
        return <div className="p-6">Teacher not found</div>
    }

    return (
        <div className=" mx-auto space-y-6">

            {/* Header */}
            {/* HEADER */}
            <PageHeader
                title="View Teacher"
                subtitle="Details of the selected teacher"
                onBack={() => navigate('/teachers')}
                actions={
                    <>
                        <Button
                            variant="secondary"
                            onClick={() => navigate(`/teachers/${id}/edit`)}
                        >
                            Edit
                        </Button>

                        <Button
                            variant="danger"
                            onClick={() => setConfirmOpen(true)}
                        >
                            Delete
                        </Button>
                    </>
                }
            />

            <div className="rounded-2xl bg-white shadow-sm">
                {/* TABS */}
                <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-4">
                    {TABS.map((t) => {
                        const count =
                            t.key === 'courses' ? data.courses?.length
                                : t.key === 'classes' ? data.classes?.length
                                    : undefined
                        return (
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
                                {t.label}{count !== undefined ? ` (${count})` : ''}
                            </button>
                        )
                    })}
                </div>

                <div className="p-6">
                    {tab === 'overview' && (
                        <div className="grid gap-8 md:grid-cols-2">
                            <div>
                                <h3 className="mb-2 text-lg font-semibold">User Details</h3>
                                <Row label="Name" value={data.user?.name} />
                                <Row label="Email" value={data.user?.email} />
                                <Row label="Phone" value={data.user?.phone} />
                                <Row label="Status" value={data.status} />
                            </div>
                            <div>
                                <h3 className="mb-2 text-lg font-semibold">Teacher Details</h3>
                                <Row label="Subject" value={data.subject} />
                                <Row label="Qualification" value={data.qualification} />
                                <Row label="Experience" value={data.experience_years != null ? `${data.experience_years} years` : undefined} />
                                <Row label="Address" value={data.address} />
                            </div>
                        </div>
                    )}

                    {tab === 'registration' && (
                        <div className="max-w-xl">
                            <Row label="Registered On" value={data.created_at ? formatDateTime(data.created_at) : undefined} />
                            <Row label="Registered" value={data.created_at ? timeAgo(data.created_at) : undefined} />
                            <Row label="Last Active" value={data.last_active ? formatDateTime(data.last_active) : undefined} />
                            <Row label="Last Active (ago)" value={data.last_active ? timeAgo(data.last_active) : undefined} />
                            <Row label="Status" value={data.status} />
                        </div>
                    )}

                    {tab === 'courses' && (
                        !data.courses?.length ? <Empty text="No courses assigned" /> : (
                            <div className="overflow-x-auto">
                                <table className="min-w-full text-sm">
                                    <thead className="text-left text-slate-500">
                                        <tr>
                                            <th className="py-2 pr-4">Course</th>
                                            <th className="py-2 pr-4">Role</th>
                                            <th className="py-2 pr-4">Type</th>
                                            <th className="py-2 pr-4">Start</th>
                                            <th className="py-2 pr-4">End</th>
                                            <th className="py-2">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.courses.map((c) => (
                                            <tr
                                                key={`${c.role}-${c.id}`}
                                                className="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
                                                onClick={() => navigate(`/courses/${c.id}`)}
                                            >
                                                <td className="py-2 pr-4 font-medium">{c.name}{c.code ? ` (${c.code})` : ''}</td>
                                                <td className="py-2 pr-4 capitalize">{c.role === 'primary' ? 'Main teacher' : 'Added teacher'}</td>
                                                <td className="py-2 pr-4">{c.class_type || '—'}</td>
                                                <td className="py-2 pr-4">{c.started_at ? formatDateTime(c.started_at) : '—'}</td>
                                                <td className="py-2 pr-4">{c.ended_at ? formatDateTime(c.ended_at) : '—'}</td>
                                                <td className="py-2 capitalize">{c.status || '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )
                    )}

                    {tab === 'classes' && (
                        !data.classes?.length ? <Empty text="No classes yet" /> : (
                            <div className="overflow-x-auto">
                                <table className="min-w-full text-sm">
                                    <thead className="text-left text-slate-500">
                                        <tr>
                                            <th className="py-2 pr-4">Class</th>
                                            <th className="py-2 pr-4">Course</th>
                                            <th className="py-2 pr-4">Scheduled</th>
                                            <th className="py-2 pr-4">Duration</th>
                                            <th className="py-2">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.classes.map((k) => (
                                            <tr key={k.id} className="border-t border-slate-100">
                                                <td className="py-2 pr-4 font-medium">
                                                    {k.class_number ? `#${k.class_number} ` : ''}{k.title}
                                                </td>
                                                <td className="py-2 pr-4">{k.course || '—'}</td>
                                                <td className="py-2 pr-4">{k.scheduled_date ? formatDateTime(k.scheduled_date) : '—'}</td>
                                                <td className="py-2 pr-4">{k.duration_minutes ? `${k.duration_minutes} min` : '—'}</td>
                                                <td className="py-2 capitalize">{k.status || '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                <p className="mt-3 text-xs text-slate-400">Showing the latest 100 classes</p>
                            </div>
                        )
                    )}
                </div>
            </div>

            {/* 🔥 Confirm Modal */}
            <ConfirmModal
                open={confirmOpen}
                title="Delete Teacher?"
                message="This cannot be undone."
                confirmText="Delete"
                onCancel={() => setConfirmOpen(false)}
                onConfirm={() =>
                    handleMutationWithToast({
                        action: () => deleteTeacher.mutateAsync(teacherId),
                        successMessage: 'Teacher deleted successfully',
                        redirect: '/teachers',
                        navigate,
                        onSuccess: () => setConfirmOpen(false),
                    })
                }
            />
        </div>
    )
}

export default TeacherViewPage