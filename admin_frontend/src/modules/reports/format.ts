import { formatDate, formatDateTime } from '../../utils/dateTime'
import type { Format } from './reportService'

/** plain-text version of a cell (used by the table, CSV and PDF) */
export const formatCell = (value: any, format: Format): string => {
  if (value === null || value === undefined || value === '') return '—'

  switch (format) {
    case 'money':
      return `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
    case 'percent':
      return `${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`
    case 'number':
      return Number(value).toLocaleString('en-IN', { maximumFractionDigits: 1 })
    case 'date':
      return formatDate(value)
    case 'datetime':
      return formatDateTime(value)
    case 'status':
      return String(value).replace('_', ' ')
    default:
      return String(value)
  }
}
