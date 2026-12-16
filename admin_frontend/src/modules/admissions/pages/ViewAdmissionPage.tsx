import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import PageHeader from '../../../components/PageHeader'
import Button from '../../../components/Button'
import Dropdown from '../../../components/Dropdown'
import ConfirmModal from '../../../components/ConfirmModal'
import { formatDate, formatDateTime } from '../../../utils/dateTime'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'

import {
  useAddToGroup,
  useAdmission,
  useDeleteAdmission,
  useUpdateAdmissionStatus,
} from '../admissionHooks'
import { daysLeft, effectiveStatus, expiryLabel } from '../admissionStatus'

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'payments', label: 'Payments' },
  { key: 'course', label: 'Course & Group' },
] as const

type TabKey = (typeof TABS)[number]['key']

const STATUS_CHOICES = ['active', 'completed', 'cancelled', 'expired']

const badge: Record<string, string> = {
  active: 'bg-green-100 text-green-700',
  expired: 'bg-red-100 text-red-700',
  completed: 'bg-blue-100 text-blue-700',
  cancelled: 'bg-gray-100 text-gray-700',
  pending: 'bg-yellow-100 text-yellow-700',
}

const money = (n?: number | string | null) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`

const Stat = ({ label, value, tone = '' }: { label: string; value: React.ReactNode; tone?: string }) => (
  <div className="rounded-xl bg-white p-4 shadow-sm">
    <p className="text-xs text-slate-500">{label}</p>
    <p className={`mt-1 text-lg font-semibold ${tone || 'text-slate-900'}`}>{value}</p>
  </div>
)

const Row = ({ label, value }: { label: string; value?: React.ReactNode }) => (
  <div className="flex justify-between gap-4 border-b border-slate-100 py-2 text-sm last:border-0">
    <span className="text-slate-500">{label}</span>
    <span className="text-right font-medium text-slate-900">{value || '—'}</span>
  </div>
)

const ViewAdmissionPage = () => {
  const { id } = useParams()
  const admissionId = Number(id)
  const navigate = useNavigate()

  const { data, isLoading } = useAdmission(admissionId)
  const remove = useDeleteAdmission()
  const addToGroup = useAddToGroup()
  const updateStatus = useUpdateAdmissionStatus()

  const [tab, setTab] = useState<TabKey>('overview')
  const [confirm, setConfirm] = useState<null | 'delete' | { status: string }>(null)

  if (isLoading) return <div className="p-6">Loading...</div>
  if (!data) return <div className="p-6">Admission not found</div>

  const status = effectiveStatus(data)
  const left = daysLeft(data.expiry_date)
  const payments: any[] = data.payments || []
  const paid = Number(data.total_paid ?? 0)
  const balance = Number(data.balance_amount ?? Number(data.net_fee ?? 0) - paid)
  const paidPct = Number(data.net_fee) > 0 ? Math.min(100, Math.round((paid / Number(data.net_fee)) * 100)) : 0

  const doAddToGroup = () =>
    handleMutationWithToast({
      action: () => addToGroup.mutateAsync(admissionId),
      loadingMessage: 'Adding to group...',
      successMessage: 'Student added to group',
    })

  const moreItems = [
    { label: 'Edit admission', onClick: () => navigate(`/admissions/${admissionId}/edit`) },
    ...(data.in_group
      ? [{ label: 'Open group chat', onClick: () => navigate('/chats') }]
      : [{ label: data.group_id ? 'Add to group' : 'Create group & add', onClick: doAddToGroup }]),
    ...(data.student?.id ? [{ label: 'View student', onClick: () => navigate(`/students/${data.student.id}`) }] : []),
    ...(data.course?.id ? [{ label: 'View course', onClick: () => navigate(`/courses/${data.course.id}`) }] : []),
    ...STATUS_CHOICES.filter((s) => s !== data.status).map((s) => ({
      label: `Mark as ${s}`,
      onClick: () => setConfirm({ status: s }),
    })),
    { label: 'Delete admission', danger: true, onClick: () => setConfirm('delete') },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admission Details"
        subtitle={`${data.student?.name ?? data.student_name} · ${data.course?.name ?? data.course_name}`}
        onBack={() => navigate('/admissions')}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(`/admissions/${admissionId}/edit`)}>
              Edit
            </Button>
            <Dropdown
              trigger={<Button variant="outline">More ▾</Button>}
              items={moreItems}
            />
          </>
        }
      />

      {/* STATS */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label="Status"
          value={
            <span className={`rounded-full px-2 py-0.5 text-sm capitalize ${badge[status] || 'bg-gray-100 text-gray-700'}`}>
              {status}
            </span>
          }
        />
        <Stat label="Course Fee" value={money(data.net_fee)} />
        <Stat label="Paid" value={`${money(paid)} (${paidPct}%)`} tone="text-green-600" />
        <Stat label="Balance" value={money(balance)} tone={balance > 0 ? 'text-red-600' : 'text-green-600'} />
      </div>

      {/* EXPIRY + GROUP ALERTS */}
      <div className="grid gap-3 md:grid-cols-2">
        {data.expiry_date && (
          <div
            className={`rounded-xl border p-4 text-sm ${
              left !== null && left < 0
                ? 'border-red-200 bg-red-50 text-red-700'
                : left !== null && left <= 7
                ? 'border-amber-200 bg-amber-50 text-amber-700'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <strong>{expiryLabel(data.expiry_date)}</strong> · expires {formatDate(data.expiry_date)}
          </div>
        )}

        <div
          className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-sm ${
            data.in_group ? 'border-green-200 bg-green-50 text-green-700' : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span>
            <strong>Course group:</strong> {data.in_group ? 'Student has joined' : 'Student has not joined'}
          </span>
          {!data.in_group && (
            <Button size="sm" loading={addToGroup.isPending} onClick={doAddToGroup}>
              {data.group_id ? 'Add to group' : 'Create group & add'}
            </Button>
          )}
        </div>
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
              {t.key === 'payments' ? ` (${payments.length})` : ''}
            </button>
          ))}
        </div>

        <div className="p-6">
          {tab === 'overview' && (
            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <h3 className="mb-2 text-lg font-semibold">Student</h3>
                <Row label="Name" value={data.student?.name ?? data.student_name} />
                <Row label="Email" value={data.student?.email} />
                <Row label="Phone" value={data.student?.phone} />
                <Row label="Total admissions" value={data.student_admissions_count} />
              </div>
              <div>
                <h3 className="mb-2 text-lg font-semibold">Admission</h3>
                <Row label="Admitted on" value={formatDate(data.admission_date)} />
                <Row label="Expires on" value={formatDate(data.expiry_date)} />
                <Row label="Teacher" value={data.teacher?.name} />
                <Row label="Actual fee" value={money(data.actual_fee)} />
                <Row label="Discount" value={money(data.discount_amount)} />
                <Row label="Discount reason" value={data.discount_reason} />
                <Row label="Created" value={data.created_at ? formatDateTime(data.created_at) : undefined} />
                <Row label="Notes" value={data.notes} />
              </div>
            </div>
          )}

          {tab === 'payments' &&
            (payments.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No payments recorded</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="text-left text-slate-500">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Date</th>
                      <th className="py-2 pr-4 font-medium">Amount</th>
                      <th className="py-2 pr-4 font-medium">Method</th>
                      <th className="py-2 pr-4 font-medium">Transaction</th>
                      <th className="py-2 font-medium">Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id} className="border-t border-slate-100">
                        <td className="py-2 pr-4">{p.paid_at ? formatDateTime(p.paid_at) : '—'}</td>
                        <td className="py-2 pr-4 font-medium">{money(p.amount)}</td>
                        <td className="py-2 pr-4 capitalize">{p.payment_method || '—'}</td>
                        <td className="py-2 pr-4">{p.transaction_no || '—'}</td>
                        <td className="py-2">{p.remarks || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {tab === 'course' && (
            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <h3 className="mb-2 text-lg font-semibold">Course</h3>
                <Row label="Name" value={data.course?.name ?? data.course_name} />
                <Row label="Fee type" value={data.course?.fee_type} />
                <Row label="Duration" value={data.course?.duration_days ? `${data.course.duration_days} days` : undefined} />
                <Row label="Renewal course" value={data.course?.is_renewal ? 'Yes' : 'No'} />
                {data.course?.id && (
                  <Button variant="secondary" className="mt-3" onClick={() => navigate(`/courses/${data.course.id}`)}>
                    Open course
                  </Button>
                )}
              </div>
              <div>
                <h3 className="mb-2 text-lg font-semibold">Course group chat</h3>
                <Row label="Group exists" value={data.group_id ? 'Yes' : 'No'} />
                <Row
                  label="Student in group"
                  value={
                    <span className={data.in_group ? 'text-green-600' : 'text-red-600'}>
                      {data.in_group ? 'Yes' : 'No'}
                    </span>
                  }
                />
                <div className="mt-3 flex gap-2">
                  {!data.in_group && (
                    <Button loading={addToGroup.isPending} onClick={doAddToGroup}>
                      {data.group_id ? 'Add to group' : 'Create group & add'}
                    </Button>
                  )}
                  {data.group_id && (
                    <Button variant="secondary" onClick={() => navigate('/chats')}>
                      Open chats
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={confirm !== null}
        title={confirm === 'delete' ? 'Delete Admission?' : 'Change status?'}
        message={
          confirm === 'delete'
            ? 'This removes the student from the course group too. It cannot be undone.'
            : `Mark this admission as ${(confirm as { status: string } | null)?.status}?`
        }
        confirmText={confirm === 'delete' ? 'Delete' : 'Confirm'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm === 'delete') {
            handleMutationWithToast({
              action: () => remove.mutateAsync(admissionId),
              loadingMessage: 'Deleting admission...',
              successMessage: 'Admission deleted',
              redirect: '/admissions',
              navigate,
              onSuccess: () => setConfirm(null),
            })
          } else if (confirm) {
            handleMutationWithToast({
              action: () => updateStatus.mutateAsync({ id: admissionId, status: confirm.status }),
              loadingMessage: 'Updating status...',
              successMessage: 'Status updated',
              onSuccess: () => setConfirm(null),
            })
          }
        }}
      />
    </div>
  )
}

export default ViewAdmissionPage
