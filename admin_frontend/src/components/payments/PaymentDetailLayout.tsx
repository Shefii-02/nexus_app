import { useState } from 'react'
import PageHeader from '../PageHeader'
import Button from '../Button'
import ConfirmModal from '../ConfirmModal'
import { formatDate, formatDateTime } from '../../utils/dateTime'
import { getInitials } from '../../modules/conversations/utils'
import { isReleased, money, type NormPayment } from './types'

interface Props {
  title: string
  personLabel: string
  payment: NormPayment
  /** other payments to the same person (this one included) */
  history: NormPayment[]
  onBack: () => void
  onEdit: () => void
  onDelete: () => void
  onOpenPerson?: () => void
  onOpenPayment: (id: number) => void
  /** release a pending payment */
  onRelease: (method: string, transactionNo: string) => Promise<void> | void
  releasing?: boolean
}

const METHODS = ['cash', 'upi', 'bank_transfer', 'cheque', 'card', 'online']

const Row = ({ label, value }: { label: string; value?: React.ReactNode }) => (
  <div className="flex justify-between gap-4 border-b border-slate-100 py-2 text-sm last:border-0">
    <span className="text-slate-500">{label}</span>
    <span className="text-right font-medium text-slate-900">{value || '—'}</span>
  </div>
)

const Stat = ({ label, value, tone = '' }: { label: string; value: React.ReactNode; tone?: string }) => (
  <div className="rounded-xl bg-white p-4 shadow-sm">
    <p className="text-xs text-slate-500">{label}</p>
    <p className={`mt-1 text-lg font-semibold ${tone || 'text-slate-900'}`}>{value}</p>
  </div>
)

const PaymentDetailLayout = ({
  title, personLabel, payment: p, history, onBack, onEdit, onDelete, onOpenPerson, onOpenPayment, onRelease, releasing,
}: Props) => {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [releaseOpen, setReleaseOpen] = useState(false)
  const [method, setMethod] = useState(p.method || 'cash')
  const [txn, setTxn] = useState(p.transactionNo || '')

  const released = isReleased(p)
  const deductionPct = p.gross + p.bonus > 0 ? Math.round((p.deduction / (p.gross + p.bonus)) * 100) : 0

  const paidOut = history.filter(isReleased)
  const totalPaid = paidOut.reduce((t, x) => t + x.net, 0)
  const pendingTotal = history.filter((x) => !isReleased(x)).reduce((t, x) => t + x.net, 0)
  const others = history.filter((x) => x.id !== p.id)

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        subtitle={`${p.person.name} · ${p.periodLabel}`}
        onBack={onBack}
        actions={
          <>
            {!released && <Button onClick={() => setReleaseOpen(true)}>Release payment</Button>}
            <Button variant="secondary" onClick={onEdit}>Edit</Button>
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>Delete</Button>
          </>
        }
      />

      {/* HERO */}
      <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-slate-800 to-slate-600 p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {p.person.avatar ? (
              <img src={p.person.avatar} alt="" className="h-14 w-14 rounded-full object-cover" />
            ) : (
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/20 text-lg font-semibold">
                {getInitials(p.person.name)}
              </span>
            )}
            <div>
              <button
                type="button"
                onClick={onOpenPerson}
                disabled={!onOpenPerson}
                className="text-left text-xl font-semibold hover:underline disabled:no-underline"
              >
                {p.person.name}
              </button>
              <p className="text-sm opacity-80">
                {[p.person.meta, p.person.phone, p.person.email].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs uppercase tracking-wide opacity-70">Net payable</p>
            <p className="text-3xl font-semibold">{money(p.net)}</p>
            <span
              className={`mt-1 inline-block rounded-full px-3 py-0.5 text-xs font-medium capitalize ${
                released ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
              }`}
            >
              {p.status}
            </span>
          </div>
        </div>
      </div>

      {/* STATS */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Gross" value={money(p.gross)} />
        <Stat label="Bonus" value={money(p.bonus)} tone="text-green-600" />
        <Stat label={`Deduction${deductionPct ? ` (${deductionPct}%)` : ''}`} value={money(p.deduction)} tone="text-red-500" />
        <Stat label="Period" value={p.periodLabel} />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* BREAKDOWN */}
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h3 className="mb-2 text-lg font-semibold">Amount breakdown</h3>
          <Row label="Gross" value={money(p.gross)} />
          {p.bonus > 0 && <Row label="Bonus" value={`+ ${money(p.bonus)}`} />}
          <Row
            label="Deduction"
            value={
              p.deduction > 0 ? (
                <span className="text-red-500">
                  − {money(p.deduction)}
                  {p.deductionReason && <span className="block text-xs font-normal text-slate-400">{p.deductionReason}</span>}
                </span>
              ) : '—'
            }
          />
          <div className="mt-2 flex justify-between border-t pt-3 text-base font-semibold">
            <span>Net payable</span>
            <span className="text-green-600">{money(p.net)}</span>
          </div>
          {p.extras.map((e) => (
            <Row key={e.label} label={e.label} value={e.value} />
          ))}
        </div>

        {/* PAYMENT DETAILS */}
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h3 className="mb-2 text-lg font-semibold">Payment details</h3>
          <Row label="Status" value={<span className="capitalize">{p.status}</span>} />
          <Row label="Method" value={<span className="capitalize">{p.method?.replace('_', ' ')}</span>} />
          <Row label="Transaction no" value={p.transactionNo} />
          <Row label="Reference" value={p.reference} />
          <Row label="Payment date" value={p.date ? formatDate(p.date) : undefined} />
          <Row label="Created by" value={p.createdBy} />
          <Row label="Released by" value={p.releasedBy} />
          <Row label="Created" value={p.createdAt ? formatDateTime(p.createdAt) : undefined} />
          <Row label="Remarks" value={p.remarks} />
        </div>
      </div>

      {/* HISTORY */}
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">{personLabel} payment history</h3>
          <p className="text-sm text-slate-500">
            {history.length} payment{history.length === 1 ? '' : 's'} · {money(totalPaid)} paid
            {pendingTotal > 0 && <span className="text-amber-600"> · {money(pendingTotal)} pending</span>}
          </p>
        </div>

        {others.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">No other payments for this {personLabel.toLowerCase()}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-slate-500">
                <tr>
                  <th className="py-2 pr-4 font-medium">Period</th>
                  <th className="py-2 pr-4 font-medium">Net</th>
                  <th className="py-2 pr-4 font-medium">Paid on</th>
                  <th className="py-2 pr-4 font-medium">Method</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {others.slice(0, 12).map((x) => (
                  <tr key={x.id} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50" onClick={() => onOpenPayment(x.id)}>
                    <td className="py-2 pr-4">{x.periodLabel}</td>
                    <td className="py-2 pr-4 font-medium">{money(x.net)}</td>
                    <td className="py-2 pr-4">{formatDate(x.date)}</td>
                    <td className="py-2 pr-4 capitalize">{x.method?.replace('_', ' ') || '—'}</td>
                    <td className="py-2 capitalize">{x.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* RELEASE DIALOG */}
      {releaseOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setReleaseOpen(false)}>
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold">Release {money(p.net)} to {p.person.name}</h3>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Payment method</label>
              <select value={method} onChange={(e) => setMethod(e.target.value)} className="w-full rounded border p-2 capitalize">
                {METHODS.map((m) => (
                  <option key={m} value={m}>{m.replace('_', ' ')}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Transaction no (optional)</label>
              <input value={txn} onChange={(e) => setTxn(e.target.value)} className="w-full rounded border p-2" />
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={() => setReleaseOpen(false)} className="flex-1 rounded-xl border px-4 py-2 text-sm">Cancel</button>
              <button
                disabled={releasing}
                onClick={async () => {
                  await onRelease(method, txn)
                  setReleaseOpen(false)
                }}
                className="flex-1 rounded-xl bg-black px-4 py-2 text-sm text-white disabled:opacity-50"
              >
                {releasing ? 'Releasing...' : 'Release'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmDelete}
        title="Delete Payment?"
        message="This action cannot be undone."
        confirmText="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => { setConfirmDelete(false); onDelete() }}
      />
    </div>
  )
}

export default PaymentDetailLayout
