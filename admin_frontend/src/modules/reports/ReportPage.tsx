import { useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { toast } from 'react-toastify'

import PageHeader from '../../components/PageHeader'
import Button from '../../components/Button'
import { useLoadMore } from '../../hooks/useLoadMore'
import { reportService, type FilterDef, type ReportDef } from './reportService'
import { formatCell } from './format'
import { downloadCsv, downloadPdf } from './exportReport'
import ReportChart from './ReportChart'

const fmt = (d: dayjs.Dayjs) => d.format('YYYY-MM-DD')

const PRESETS: { label: string; range: () => [string, string] }[] = [
  { label: 'Today', range: () => [fmt(dayjs()), fmt(dayjs())] },
  { label: '7 days', range: () => [fmt(dayjs().subtract(6, 'day')), fmt(dayjs())] },
  { label: '30 days', range: () => [fmt(dayjs().subtract(29, 'day')), fmt(dayjs())] },
  { label: 'This month', range: () => [fmt(dayjs().startOf('month')), fmt(dayjs())] },
  { label: 'Last month', range: () => [fmt(dayjs().subtract(1, 'month').startOf('month')), fmt(dayjs().subtract(1, 'month').endOf('month'))] },
  { label: 'This year', range: () => [fmt(dayjs().startOf('year')), fmt(dayjs())] },
]

/** starting values for each report's filters */
const defaultsFor = (def?: ReportDef): Record<string, string> => {
  const v: Record<string, string> = {}
  for (const f of def?.filters ?? []) {
    if (f.key === 'from') v.from = fmt(dayjs().subtract(29, 'day'))
    else if (f.key === 'to') v.to = fmt(dayjs())
    else if (f.key === 'date') v.date = fmt(dayjs())
    else if (f.key === 'year') v.year = String(dayjs().year())
    else if (f.key === 'days') v.days = '30'
    else if (f.key === 'threshold') v.threshold = '75'
    else if (f.key === 'role' && def?.key === 'daily-absentees') v.role = 'student'
  }
  return v
}

const statusStyle = (s: string) =>
  ['active', 'released', 'paid', 'completed', 'present'].includes(s)
    ? 'bg-green-100 text-green-700'
    : ['expired', 'cancelled', 'absent'].includes(s)
    ? 'bg-red-100 text-red-700'
    : 'bg-yellow-100 text-yellow-700'

const ReportPage = () => {
  const { key = '' } = useParams()
  const navigate = useNavigate()

  const catalog = useQuery({ queryKey: ['report-catalog'], queryFn: reportService.catalog })
  const def = catalog.data?.reports.find((r) => r.key === key)

  // filters are kept per report; changing the report resets them to its defaults
  const [filterState, setFilterState] = useState<{ key: string; values: Record<string, string> }>({ key: '', values: {} })
  const values = filterState.key === key ? filterState.values : defaultsFor(def)
  const setValues = (v: Record<string, string>) => setFilterState({ key, values: v })

  const clean = useMemo(() => Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '')), [values])

  const report = useQuery({
    queryKey: ['report', key, clean],
    queryFn: () => reportService.run(key, clean),
    enabled: !!def,
    placeholderData: (prev) => prev,
  })

  // table: search, sort, load more
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null)

  const data = report.data
  const rows = useMemo(() => {
    if (!data) return []
    const q = search.trim().toLowerCase()
    let list = q
      ? data.rows.filter((r) => data.columns.some((c) => formatCell(r[c.key], c.format).toLowerCase().includes(q)))
      : data.rows
    if (sort) {
      list = [...list].sort((a, b) => {
        const x = a[sort.key], y = b[sort.key]
        const n = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true })
        return n * sort.dir
      })
    }
    return list
  }, [data, search, sort])

  const lm = useLoadMore(rows.length, 25)
  const shown = rows.slice(0, lm.visible)

  const chartRefs = useRef<(HTMLDivElement | null)[]>([])
  const [pdfBusy, setPdfBusy] = useState(false)

  const setFilter = (k: string, v: string) => {
    setValues({ ...values, [k]: v })
    lm.reset()
  }

  const options = (f: FilterDef) =>
    f.type === 'select' ? f.options ?? (f.source ? catalog.data?.options[f.source] ?? [] : []) : []

  if (catalog.isLoading) return <div className="p-6">Loading...</div>
  if (!def) {
    return (
      <div className="space-y-4 p-6">
        <p>Report not found.</p>
        <Button onClick={() => navigate('/reports')}>All reports</Button>
      </div>
    )
  }

  const hasRange = def.filters.some((f) => f.key === 'from')

  return (
    <div className="space-y-6">
      <PageHeader
        title={def.title}
        subtitle={def.description}
        onBack={() => navigate('/reports')}
        actions={
          <>
            <Button variant="secondary" disabled={!data || !data.rows.length} onClick={() => data && downloadCsv(data)}>
              Download CSV
            </Button>
            <Button
              loading={pdfBusy}
              disabled={!data}
              onClick={async () => {
                if (!data) return
                setPdfBusy(true)
                try {
                  await downloadPdf(data, chartRefs.current)
                } catch {
                  toast.error('Could not create the PDF')
                } finally {
                  setPdfBusy(false)
                }
              }}
            >
              Download PDF
            </Button>
          </>
        }
      />

      {/* FILTERS */}
      <div className="space-y-3 rounded-xl bg-white p-4 shadow-sm">
        {hasRange && (
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-600 hover:bg-slate-100"
                onClick={() => {
                  const [from, to] = p.range()
                  setValues({ ...values, from, to })
                  lm.reset()
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {def.filters.map((f) => (
            <label key={f.key} className="flex flex-col gap-1 text-xs text-slate-500">
              {f.label}
              {f.type === 'date' ? (
                <input type="date" value={values[f.key] ?? ''} onChange={(e) => setFilter(f.key, e.target.value)} className="rounded border p-2 text-sm text-slate-900" />
              ) : (
                <select value={values[f.key] ?? ''} onChange={(e) => setFilter(f.key, e.target.value)} className="rounded border p-2 text-sm text-slate-900">
                  <option value="">All</option>
                  {options(f).map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              )}
            </label>
          ))}
        </div>

        <button type="button" className="text-sm text-blue-600 hover:underline" onClick={() => { setValues(defaultsFor(def)); lm.reset() }}>
          Reset filters
        </button>
      </div>

      {report.isError && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600">Could not load this report. Check the filters and try again.</div>
      )}

      {report.isFetching && !data && <p className="text-sm text-slate-500">Loading report...</p>}

      {data && (
        <div className={report.isFetching ? 'space-y-6 opacity-60 transition' : 'space-y-6 transition'}>
          {/* SUMMARY */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {data.summary.map((c) => (
              <div key={c.label} className="rounded-xl bg-white p-4 shadow-sm">
                <p className="text-xs text-slate-500">{c.label}</p>
                <p className="mt-1 text-xl font-semibold text-slate-900">{formatCell(c.value, c.format)}</p>
                {c.hint && <p className="text-xs text-slate-400">{c.hint}</p>}
              </div>
            ))}
          </div>

          {/* CHARTS */}
          {data.charts.length > 0 && (
            <div className={`grid gap-4 ${data.charts.length > 1 ? 'lg:grid-cols-2' : ''}`}>
              {data.charts.map((c, i) => (
                <ReportChart key={c.title} chart={c} ref={(el) => { chartRefs.current[i] = el }} />
              ))}
            </div>
          )}

          {/* TABLE */}
          <div className="rounded-xl bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <h3 className="font-semibold">
                Details <span className="text-sm font-normal text-slate-400">({rows.length}{rows.length !== data.rows.length ? ` of ${data.rows.length}` : ''} rows)</span>
              </h3>
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); lm.reset() }}
                placeholder="Search in table..."
                className="w-full rounded border p-2 text-sm sm:w-64"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    {data.columns.map((c) => (
                      <th
                        key={c.key}
                        onClick={() => setSort((s) => (s?.key === c.key ? (s.dir === 1 ? { key: c.key, dir: -1 } : null) : { key: c.key, dir: 1 }))}
                        className={`cursor-pointer select-none whitespace-nowrap p-3 text-${c.align} font-medium`}
                      >
                        {c.label}
                        {sort?.key === c.key && (sort.dir === 1 ? ' ▲' : ' ▼')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.length === 0 ? (
                    <tr><td colSpan={data.columns.length} className="p-6 text-center text-slate-400">No records for these filters</td></tr>
                  ) : (
                    shown.map((r, i) => (
                      <tr key={i} className="border-t hover:bg-gray-50">
                        {data.columns.map((c) => (
                          <td key={c.key} className={`p-3 text-${c.align} ${c.format === 'money' ? 'font-medium' : ''}`}>
                            {c.format === 'status' && r[c.key] ? (
                              <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${statusStyle(String(r[c.key]))}`}>
                                {formatCell(r[c.key], c.format)}
                              </span>
                            ) : (
                              formatCell(r[c.key], c.format)
                            )}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {lm.hasMore && (
              <div ref={lm.sentinel} className="flex justify-center p-4">
                <Button variant="secondary" onClick={lm.more}>Load more ({lm.remaining} remaining)</Button>
              </div>
            )}
          </div>

          <p className="text-xs text-slate-400">Generated {dayjs(data.generated_at).format('DD MMM YYYY, hh:mm A')}</p>
        </div>
      )}
    </div>
  )
}

export default ReportPage
