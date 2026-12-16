import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import PageHeader from '../components/PageHeader'
import Button from '../components/Button'
import StatCards, { type StatCardDef } from '../components/StatCards'
import apiClient from '../services/apiClient'
import { formatDateTime } from '../utils/dateTime'
import { useLoadMore } from '../hooks/useLoadMore'

interface OtpVerification {
  id: number
  email: string | null
  phone: string
  type: string
  device_id: string
  is_used: boolean
  otp_code: string
  expires_at: string
  verified_at: string | null
  created_at: string
  delivery_status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed' | 'skipped' | null
  sent_at: string | null
  delivered_at: string | null
  read_at: string | null
  delivery_error: string | null
}

type Status = 'all' | 'used' | 'unused' | 'expired' | 'active'
type Delivery = '' | 'delivered' | 'sent' | 'failed' | 'skipped' | 'unknown'

/** delivered and read both mean the phone received it */
const deliveryOf = (o: OtpVerification): Exclude<Delivery, ''> => {
  const d = o.delivery_status
  if (d === 'delivered' || d === 'read') return 'delivered'
  if (d === 'sent' || d === 'pending') return 'sent'
  if (d === 'failed') return 'failed'
  if (d === 'skipped') return 'skipped'
  return 'unknown'
}

const DELIVERY_STYLE: Record<Exclude<Delivery, ''>, string> = {
  delivered: 'bg-green-100 text-green-700',
  sent: 'bg-blue-100 text-blue-700',
  failed: 'bg-red-100 text-red-700',
  skipped: 'bg-gray-100 text-gray-600',
  unknown: 'bg-gray-100 text-gray-500',
}

const DELIVERY_LABEL: Record<Exclude<Delivery, ''>, string> = {
  delivered: 'Delivered',
  sent: 'Sent',
  failed: 'Failed',
  skipped: 'Not sent',
  unknown: 'Not tracked',
}

const fmt = (d: dayjs.Dayjs) => d.format('YYYY-MM-DD')

const PRESETS = [
  { label: 'Today', from: () => fmt(dayjs()), to: () => fmt(dayjs()) },
  { label: '7 days', from: () => fmt(dayjs().subtract(6, 'day')), to: () => fmt(dayjs()) },
  { label: '30 days', from: () => fmt(dayjs().subtract(29, 'day')), to: () => fmt(dayjs()) },
  { label: 'This month', from: () => fmt(dayjs().startOf('month')), to: () => fmt(dayjs()) },
]

const stateOf = (o: OtpVerification): 'used' | 'expired' | 'active' =>
  o.is_used ? 'used' : dayjs(o.expires_at).isBefore(dayjs()) ? 'expired' : 'active'

const STATE_STYLE: Record<string, string> = {
  used: 'bg-green-100 text-green-700',
  expired: 'bg-red-100 text-red-700',
  active: 'bg-blue-100 text-blue-700',
}

const OtpListPage = () => {
  const [from, setFrom] = useState(fmt(dayjs().subtract(29, 'day')))
  const [to, setTo] = useState(fmt(dayjs()))
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [status, setStatus] = useState<Status>('all')
  const [type, setType] = useState('')
  const [delivery, setDelivery] = useState<Delivery>('')

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350)
    return () => clearTimeout(t)
  }, [search])

  // date range and search go to the server; the status cards are worked out here
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['otp-usages', from, to, debounced],
    queryFn: () =>
      apiClient
        .get('/otp-usages', { params: { from, to, phone: debounced || undefined } })
        .then((r) => (r.data.success ? (r.data.data as OtpVerification[]) : [])),
    placeholderData: (prev) => prev,
  })

  const all = data ?? []

  const types = useMemo(() => Array.from(new Set(all.map((o) => o.type).filter(Boolean))).sort(), [all])

  const counts = useMemo(() => {
    const c = { used: 0, expired: 0, active: 0 }
    all.forEach((o) => { c[stateOf(o)]++ })
    const verifiedSecs = all.filter((o) => o.is_used && o.verified_at).map((o) => dayjs(o.verified_at).diff(dayjs(o.created_at), 'second'))
    const d = { delivered: 0, sent: 0, failed: 0, skipped: 0, unknown: 0 }
    all.forEach((o) => { d[deliveryOf(o)]++ })
    return {
      ...c,
      delivery: d,
      total: all.length,
      phones: new Set(all.map((o) => o.phone)).size,
      rate: all.length ? Math.round((c.used / all.length) * 100) : 0,
      avgVerify: verifiedSecs.length ? Math.round(verifiedSecs.reduce((a, b) => a + b, 0) / verifiedSecs.length) : null,
    }
  }, [all])

  // how many OTPs each phone requested in this range
  const perPhone = useMemo(() => {
    const m = new Map<string, number>()
    all.forEach((o) => m.set(o.phone, (m.get(o.phone) ?? 0) + 1))
    return m
  }, [all])

  const rows = useMemo(
    () =>
      all
        .filter((o) => status === 'all' || (status === 'unused' ? !o.is_used : stateOf(o) === status))
        .filter((o) => !type || o.type === type)
        .filter((o) => !delivery || deliveryOf(o) === delivery),
    [all, status, type, delivery]
  )

  const lm = useLoadMore(rows.length, 25)
  const shown = rows.slice(0, lm.visible)

  const cards: StatCardDef<Status>[] = [
    { key: 'all', label: 'OTPs sent', value: counts.total, sub: `${counts.phones} phone${counts.phones === 1 ? '' : 's'}` },
    { key: 'used', label: 'Used', value: counts.used, sub: `${counts.rate}% success rate`, tone: 'text-green-600' },
    { key: 'unused', label: 'Not used', value: counts.expired + counts.active, sub: `${counts.active} still valid`, tone: 'text-amber-600' },
    { key: 'expired', label: 'Expired unused', value: counts.expired, tone: 'text-red-600' },
  ]

  const reset = () => lm.reset()

  return (
    <div className="space-y-6">
      <PageHeader
        title="OTP Usage"
        subtitle="Every OTP sent, whether it was used, and when"
        actions={<Button variant="secondary" loading={isFetching} onClick={() => refetch()}>Refresh</Button>}
      />

      <StatCards cards={cards} active={status} onSelect={(k) => { setStatus(k); reset() }} />

      <p className="text-sm text-slate-500">
        Delivery:{' '}
        <strong className="text-green-600">{counts.delivery.delivered} delivered</strong> ·{' '}
        <strong className="text-blue-600">{counts.delivery.sent} sent, awaiting receipt</strong> ·{' '}
        <strong className="text-red-600">{counts.delivery.failed} failed</strong>
        {counts.delivery.unknown > 0 && <> · {counts.delivery.unknown} not tracked (sent before delivery tracking)</>}
      </p>

      {counts.avgVerify !== null && (
        <p className="text-sm text-slate-500">
          Average time to verify: <strong>{counts.avgVerify < 90 ? `${counts.avgVerify}s` : `${Math.round(counts.avgVerify / 60)} min`}</strong>
        </p>
      )}

      {/* FILTERS */}
      <div className="space-y-3 rounded-xl bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-600 hover:bg-slate-100"
              onClick={() => { setFrom(p.from()); setTo(p.to()); reset() }}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); reset() }}
            placeholder="Search phone or email..."
            className="rounded border p-2 lg:col-span-2"
          />
          <input type="date" value={from} max={to} onChange={(e) => { setFrom(e.target.value); reset() }} className="rounded border p-2" title="From" />
          <input type="date" value={to} min={from} onChange={(e) => { setTo(e.target.value); reset() }} className="rounded border p-2" title="To" />
          <select value={type} onChange={(e) => { setType(e.target.value); reset() }} className="rounded border p-2 capitalize">
            <option value="">All types</option>
            {types.map((t) => (
              <option key={t} value={t}>{t.replace('_', ' ')}</option>
            ))}
          </select>
          <select value={delivery} onChange={(e) => { setDelivery(e.target.value as Delivery); reset() }} className="rounded border p-2">
            <option value="">All delivery</option>
            <option value="delivered">Delivered</option>
            <option value="sent">Sent, no receipt yet</option>
            <option value="failed">Failed</option>
            <option value="skipped">Not sent</option>
            <option value="unknown">Not tracked</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-500">Usage:</span>
          {(['all', 'used', 'unused', 'active', 'expired'] as Status[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => { setStatus(s); reset() }}
              className={`rounded-full px-3 py-1 text-xs capitalize ${
                status === s ? 'bg-slate-900 text-white' : 'border border-slate-300 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {s === 'unused' ? 'Not used' : s === 'active' ? 'Valid now' : s}
            </button>
          ))}
        </div>
      </div>

      {/* TABLE */}
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="p-3 text-left">Phone / email</th>
              <th className="p-3 text-left">Type</th>
              <th className="p-3 text-left">OTP</th>
              <th className="p-3 text-left">Delivery</th>
              <th className="p-3 text-left">Used?</th>
              <th className="p-3 text-left">Verified at</th>
              <th className="p-3 text-left">Expires</th>
              <th className="p-3 text-left">Sent</th>
              <th className="p-3 text-right">Requests</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={9} className="p-6 text-center text-slate-400">Loading...</td></tr>
            ) : shown.length === 0 ? (
              <tr><td colSpan={9} className="p-6 text-center text-slate-400">No OTPs match these filters</td></tr>
            ) : (
              shown.map((o) => {
                const st = stateOf(o)
                return (
                  <tr key={o.id} className="border-t hover:bg-gray-50">
                    <td className="p-3">
                      <div className="font-medium">{o.phone}</div>
                      {o.email && <div className="text-xs text-slate-400">{o.email}</div>}
                    </td>
                    <td className="p-3 capitalize">{o.type?.replace('_', ' ') || '—'}</td>
                    <td className="p-3 font-mono tracking-widest">{o.otp_code}</td>
                    <td className="p-3">
                      {(() => {
                        const d = deliveryOf(o)
                        return (
                          <div title={o.delivery_error ?? undefined}>
                            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${DELIVERY_STYLE[d]}`}>
                              {o.delivery_status === 'read' ? 'Read' : DELIVERY_LABEL[d]}
                            </span>
                            <div className="mt-1 text-xs text-slate-400">
                              {d === 'delivered' && o.delivered_at && `at ${formatDateTime(o.delivered_at)}`}
                              {d === 'sent' && o.sent_at && `sent ${formatDateTime(o.sent_at)}`}
                              {d === 'failed' && (o.delivery_error ? o.delivery_error.slice(0, 40) : 'could not send')}
                            </div>
                          </div>
                        )
                      })()}
                    </td>
                    <td className="p-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATE_STYLE[st]}`}>
                        {st === 'used' ? 'Used' : st === 'expired' ? 'Expired' : 'Not used'}
                      </span>
                    </td>
                    <td className="p-3">{o.verified_at ? formatDateTime(o.verified_at) : '—'}</td>
                    <td className="p-3">{formatDateTime(o.expires_at)}</td>
                    <td className="p-3">{formatDateTime(o.created_at)}</td>
                    <td className="p-3 text-right">
                      <span className={(perPhone.get(o.phone) ?? 0) >= 5 ? 'font-semibold text-red-600' : ''}>
                        {perPhone.get(o.phone) ?? 1}
                      </span>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {lm.hasMore && (
        <div ref={lm.sentinel} className="flex justify-center">
          <Button onClick={lm.more}>Load more ({lm.remaining} remaining)</Button>
        </div>
      )}
      {all.length >= 5000 && (
        <p className="text-center text-xs text-amber-600">Showing the latest 5,000 OTPs — narrow the date range to see older ones.</p>
      )}
    </div>
  )
}

export default OtpListPage
