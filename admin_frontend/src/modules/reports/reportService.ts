import apiClient from '../../services/apiClient'

export type FilterDef =
  | { key: string; type: 'date'; label: string }
  | { key: string; type: 'select'; label: string; source?: string; options?: { value: string; label: string }[] }

export interface ReportDef {
  key: string
  group: string
  title: string
  description: string
  filters: FilterDef[]
}

export type Option = { value: string; label: string }

export interface Catalog {
  reports: ReportDef[]
  options: Record<string, Option[]>
}

export type Format = 'text' | 'number' | 'money' | 'percent' | 'date' | 'datetime' | 'status'

export interface ReportColumn {
  key: string
  label: string
  format: Format
  align: 'left' | 'right'
}

export interface SummaryCard {
  label: string
  value: number | string | null
  format: Format
  hint?: string | null
}

export interface ChartDef {
  type: 'bar' | 'line' | 'pie'
  title: string
  xKey: string
  series: { key: string; label: string }[]
  data: Record<string, any>[]
}

export interface ReportResult {
  key: string
  title: string
  group: string
  generated_at: string
  filters: Record<string, string>
  summary: SummaryCard[]
  charts: ChartDef[]
  columns: ReportColumn[]
  rows: Record<string, any>[]
}

export const reportService = {
  catalog: () => apiClient.get<{ data: Catalog }>('/report-center').then((r) => r.data.data),

  run: (key: string, params: Record<string, string>) =>
    apiClient.get<{ data: ReportResult }>(`/report-center/${key}`, { params }).then((r) => r.data.data),
}
