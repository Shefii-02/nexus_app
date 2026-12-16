import { AlertCircle, CheckCircle2, Clock } from 'lucide-react'
import { formatDate, formatDateTime } from '../../../utils/dateTime'
import type { Renewal } from '../RenewalService'

interface Props {
  data: Renewal[]
  loading: boolean
  /** history shows what was paid; due shows what is owed with a Renew action */
  mode: 'due' | 'history'
  onPay?: (row: Renewal) => void
  onOpen?: (row: Renewal) => void
}

const money = (n: number | string | null | undefined) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`

const expiryNote = (r: Renewal) => {
  const d = r.days_to_expiry
  if (d == null) return ''
  if (d < 0) return `Expired ${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'} ago`
  if (d === 0) return 'Expires today'
  return `${d} day${d === 1 ? '' : 's'} left`
}

const StatusBadge = ({ row }: { row: Renewal }) => {
  if (row.status === 'paid')
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700">
        <CheckCircle2 className="h-3 w-3" /> Paid
      </span>
    )
  if (row.status === 'pending' && row.is_overdue)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-600">
        <AlertCircle className="h-3 w-3" /> Overdue
      </span>
    )
  if (row.status === 'pending')
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-600">
        <Clock className="h-3 w-3" /> Due soon
      </span>
    )
  return (
    <span className="rounded-full bg-gray-100 px-2 py-1 text-xs font-medium capitalize text-gray-700">
      {row.status}
    </span>
  )
}

const RenewalTable = ({ data, loading, mode, onPay, onOpen }: Props) => {
  if (loading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-gray-100" />
        ))}
      </div>
    )
  }

  if (!data.length) {
    return (
      <div className="py-16 text-center text-gray-400">
        <Clock className="mx-auto mb-2 h-8 w-8" />
        <p>No renewals found</p>
      </div>
    )
  }

  const history = mode === 'history'

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
          <tr>
            <th className="px-4 py-3 text-left">Student</th>
            <th className="px-4 py-3 text-left">Course</th>
            <th className="px-4 py-3 text-left">{history ? 'Renewal period' : 'Current expiry'}</th>
            {!history && <th className="px-4 py-3 text-left">Renews to</th>}
            <th className="px-4 py-3 text-left">Status</th>
            {history && <th className="px-4 py-3 text-left">Paid on</th>}
            <th className="px-4 py-3 text-right">Amount</th>
            {!history && <th className="px-4 py-3 text-right">Action</th>}
          </tr>
        </thead>

        <tbody className="divide-y divide-gray-100">
          {data.map((row) => (
            <tr
              key={row.id}
              className={`transition-colors hover:bg-gray-50 ${onOpen ? 'cursor-pointer' : ''}`}
              onClick={() => onOpen?.(row)}
            >
              <td className="px-4 py-3">
                <div className="font-medium text-gray-900">{row.student_detail?.name ?? row.student ?? '—'}</div>
                <div className="text-xs text-gray-500">{row.student_detail?.phone ?? ''}</div>
              </td>

              <td className="px-4 py-3 text-gray-600">
                <div>{row.course_detail?.name ?? row.course ?? '—'}</div>
                {row.course_detail?.fee_type && (
                  <div className="text-xs capitalize text-gray-400">{row.course_detail.fee_type}</div>
                )}
              </td>

              <td className="px-4 py-3 text-gray-600">
                {history ? (
                  <>
                    {formatDate(row.renewal_from)} → {formatDate(row.renewal_to)}
                  </>
                ) : (
                  <>
                    {formatDate(row.current_expiry_date)}
                    <div className={`text-xs ${row.is_overdue ? 'text-red-600' : 'text-amber-600'}`}>
                      {expiryNote(row)}
                    </div>
                  </>
                )}
              </td>

              {!history && <td className="px-4 py-3 text-gray-600">{formatDate(row.renewal_to)}</td>}

              <td className="px-4 py-3">
                <StatusBadge row={row} />
              </td>

              {history && (
                <td className="px-4 py-3 text-gray-600">{row.paid_at ? formatDateTime(row.paid_at) : '—'}</td>
              )}

              <td className="px-4 py-3 text-right">
                <div className="font-semibold text-gray-900">{money(row.final_amount)}</div>
                {Number(row.discount_amount) > 0 && (
                  <div className="text-xs text-gray-400">
                    {money(row.amount)} − {money(row.discount_amount)}
                  </div>
                )}
              </td>

              {!history && (
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onPay?.(row)
                    }}
                    className="rounded-lg bg-black px-3 py-1.5 text-xs text-white transition-colors hover:bg-gray-800"
                  >
                    Mark paid
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default RenewalTable
