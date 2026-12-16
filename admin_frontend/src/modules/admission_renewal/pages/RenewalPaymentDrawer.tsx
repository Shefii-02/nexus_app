import { useState } from 'react'
import { useMarkRenewalPaid } from '../RenewalHooks'
import type { Renewal } from '../RenewalService'
import { formatDate } from '../../../utils/dateTime'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'

interface Props {
  open: boolean
  renewal: Renewal
  onClose: () => void
}

const METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'online', label: 'Online' },
]

const money = (n: number | string) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`

const RenewalPaymentDrawer = ({ open, renewal, onClose }: Props) => {
  const pay = useMarkRenewalPaid()
  const [method, setMethod] = useState('cash')

  if (!open) return null

  const confirm = () =>
    handleMutationWithToast({
      action: () => pay.mutateAsync({ id: renewal.id, method }),
      loadingMessage: 'Recording payment...',
      successMessage: 'Renewal paid — expiry extended',
      onSuccess: onClose,
    })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold">Renew course</h3>

        <div className="space-y-1 rounded-xl bg-gray-50 p-4 text-sm">
          <p className="font-semibold text-gray-900">{renewal.student_detail?.name ?? renewal.student}</p>
          <p className="text-gray-500">{renewal.course_detail?.name ?? renewal.course}</p>
          <p className="text-xs text-gray-400">
            Current expiry {formatDate(renewal.current_expiry_date)} → new expiry {formatDate(renewal.renewal_to)}
          </p>
          {renewal.is_overdue && (
            <span className="inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-600">
              Overdue
            </span>
          )}
        </div>

        <div className="space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-gray-500">Fee</span><span>{money(renewal.amount)}</span></div>
          <div className="flex justify-between"><span className="text-gray-500">Discount</span><span>− {money(renewal.discount_amount)}</span></div>
          <div className="flex justify-between border-t pt-2 text-base font-semibold">
            <span>Amount to collect</span><span>{money(renewal.final_amount)}</span>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-700">Payment method</label>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className="w-full rounded border p-2">
            {METHODS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 pt-2">
          <button onClick={onClose} className="flex-1 rounded-xl border px-4 py-2 text-sm">Cancel</button>
          <button
            onClick={confirm}
            disabled={pay.isPending}
            className="flex-1 rounded-xl bg-black px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {pay.isPending ? 'Saving...' : `Collect ${money(renewal.final_amount)}`}
          </button>
        </div>
      </div>
    </div>
  )
}

export default RenewalPaymentDrawer
