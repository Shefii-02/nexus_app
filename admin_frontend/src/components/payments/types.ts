// Teacher and staff payments are shaped differently by the API; both are mapped
// into this one shape so the list and detail screens can be shared.
export interface NormPayment {
  id: number
  person: {
    id?: number
    name: string
    email?: string
    phone?: string
    avatar?: string | null
    meta?: string
  }
  periodLabel: string
  /** YYYY-MM, used by the month filter and the "this month" card */
  monthKey: string
  gross: number
  bonus: number
  deduction: number
  deductionReason?: string
  net: number
  method?: string
  reference?: string
  transactionNo?: string
  date?: string
  remarks?: string
  status: string
  createdBy?: string
  releasedBy?: string
  createdAt?: string
  /** extra label/value rows shown on the detail page */
  extras: { label: string; value: string | number | undefined }[]
}

export const money = (n: number | string | null | undefined) =>
  `₹${Number(n ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

export const isReleased = (p: { status: string }) => p.status === 'released'
