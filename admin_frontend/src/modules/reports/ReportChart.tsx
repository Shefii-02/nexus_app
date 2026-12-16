import { forwardRef } from 'react'
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { ChartDef } from './reportService'

const COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d']
const AXIS = '#94a3b8'

const compact = (n: any) => {
  const v = Number(n)
  if (!isFinite(v)) return String(n)
  if (Math.abs(v) >= 1e7) return `${(v / 1e7).toFixed(1)}Cr`
  if (Math.abs(v) >= 1e5) return `${(v / 1e5).toFixed(1)}L`
  if (Math.abs(v) >= 1e3) return `${(v / 1e3).toFixed(1)}k`
  return String(v)
}

const ReportChart = forwardRef<HTMLDivElement, { chart: ChartDef }>(({ chart }, ref) => {
  const empty = !chart.data.length

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <h3 className="mb-3 text-sm font-semibold text-slate-700">{chart.title}</h3>

      <div ref={ref} className="h-64">
        {empty ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">No data for these filters</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {chart.type === 'pie' ? (
              <PieChart>
                <Pie
                  data={chart.data}
                  dataKey={chart.series[0].key}
                  nameKey={chart.xKey}
                  innerRadius={48}
                  outerRadius={86}
                  paddingAngle={2}
                  label={(e: any) => e[chart.xKey]}
                  isAnimationActive={false}
                >
                  {chart.data.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            ) : chart.type === 'line' ? (
              <LineChart data={chart.data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey={chart.xKey} stroke={AXIS} fontSize={11} />
                <YAxis stroke={AXIS} fontSize={11} tickFormatter={compact} width={48} />
                <Tooltip />
                {chart.series.length > 1 && <Legend />}
                {chart.series.map((s, i) => (
                  <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={false} isAnimationActive={false} />
                ))}
              </LineChart>
            ) : (
              <BarChart data={chart.data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey={chart.xKey} stroke={AXIS} fontSize={11} interval={0} tickFormatter={(v) => (String(v).length > 10 ? `${String(v).slice(0, 9)}…` : v)} />
                <YAxis stroke={AXIS} fontSize={11} tickFormatter={compact} width={48} />
                <Tooltip />
                {chart.series.length > 1 && <Legend />}
                {chart.series.map((s, i) => (
                  <Bar key={s.key} dataKey={s.key} name={s.label} fill={COLORS[i % COLORS.length]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
})

export default ReportChart
