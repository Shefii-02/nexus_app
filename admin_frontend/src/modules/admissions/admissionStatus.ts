import dayjs from 'dayjs'

export const EXPIRING_SOON_DAYS = 7

/** whole days from today to the expiry date (negative = already expired) */
export const daysLeft = (expiry?: string | null): number | null => {
  if (!expiry) return null
  const end = dayjs(expiry).startOf('day')
  if (!end.isValid()) return null
  return end.diff(dayjs().startOf('day'), 'day')
}

/**
 * The stored status stays "active" after the expiry date passes, so show (and
 * filter by) "expired" once the date is over. Other statuses are left alone.
 */
export const effectiveStatus = (item: { status?: string; expiry_date?: string | null }): string => {
  const left = daysLeft(item.expiry_date)
  if (item.status === 'active' && left !== null && left < 0) return 'expired'
  return item.status ?? ''
}

export const isExpiringSoon = (item: { status?: string; expiry_date?: string | null }) => {
  const left = daysLeft(item.expiry_date)
  return effectiveStatus(item) === 'active' && left !== null && left >= 0 && left <= EXPIRING_SOON_DAYS
}

export const expiryLabel = (expiry?: string | null) => {
  const left = daysLeft(expiry)
  if (left === null) return ''
  if (left < 0) return `Expired ${Math.abs(left)} day${Math.abs(left) === 1 ? '' : 's'} ago`
  if (left === 0) return 'Expires today'
  return `${left} day${left === 1 ? '' : 's'} left`
}
