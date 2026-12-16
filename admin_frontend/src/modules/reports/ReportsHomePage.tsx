import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import PageHeader from '../../components/PageHeader'
import { reportService } from './reportService'

const GROUP_STYLE: Record<string, string> = {
  Finance: 'bg-green-100 text-green-700',
  Admissions: 'bg-blue-100 text-blue-700',
  Attendance: 'bg-amber-100 text-amber-700',
  Academics: 'bg-purple-100 text-purple-700',
}

const ReportsHomePage = () => {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const { data, isLoading, error } = useQuery({ queryKey: ['report-catalog'], queryFn: reportService.catalog })

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase()
    const map = new Map<string, NonNullable<typeof data>['reports']>()
    for (const r of data?.reports ?? []) {
      if (q && !`${r.title} ${r.description} ${r.group}`.toLowerCase().includes(q)) continue
      map.set(r.group, [...(map.get(r.group) ?? []), r])
    }
    return [...map.entries()]
  }, [data, search])

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" subtitle="Charts, tables and PDF downloads for every part of the institute" />

      <div className="rounded-xl bg-white p-4 shadow-sm">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search reports..."
          className="w-full rounded border p-2 md:w-96"
        />
      </div>

      {isLoading && <p className="text-sm text-slate-500">Loading reports...</p>}
      {error && <p className="rounded bg-red-50 p-4 text-sm text-red-600">Could not load the report list. Reports are for admins and staff only.</p>}

      {groups.map(([group, reports]) => (
        <section key={group} className="space-y-3">
          <h2 className="text-lg font-semibold">{group}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {reports.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => navigate(`/reports/${r.key}`)}
                className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-blue-400 hover:shadow"
              >
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${GROUP_STYLE[r.group] ?? 'bg-slate-100 text-slate-600'}`}>
                  {r.group}
                </span>
                <div className="mt-2 font-semibold text-slate-900">{r.title}</div>
                <p className="mt-1 text-sm text-slate-500">{r.description}</p>
              </button>
            ))}
          </div>
        </section>
      ))}

      {!isLoading && !error && groups.length === 0 && <p className="text-sm text-slate-500">No reports match "{search}"</p>}
    </div>
  )
}

export default ReportsHomePage
