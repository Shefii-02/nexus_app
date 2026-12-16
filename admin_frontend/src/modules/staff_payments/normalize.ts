import type { NormPayment } from '../../components/payments/types'
import type { StaffPayment } from './staffPaymentService'

export const normStaffPayment = (p: StaffPayment): NormPayment => ({
  id: p.id,
  person: {
    id: p.staff?.id ?? p.staff_id,
    name: p.staff?.name ?? '',
    email: p.staff?.email,
    phone: p.staff?.phone,
    avatar: p.staff?.avatar,
    meta: [p.staff?.designation, p.staff?.department].filter(Boolean).join(' · ') || 'Staff',
  },
  periodLabel: p.salary_month,
  monthKey: (p.payment_date || p.salary_month || '').slice(0, 7),
  gross: Number(p.salary_amount ?? 0),
  bonus: Number(p.bonus_amount ?? 0),
  deduction: Number(p.deduction_amount ?? 0),
  deductionReason: p.deduction_reason,
  net: Number(p.final_amount ?? 0),
  method: p.payment_method,
  reference: p.payment_reference,
  transactionNo: p.transaction_no,
  date: p.payment_date,
  remarks: p.remarks,
  status: p.status,
  createdBy: p.created_by_name,
  releasedBy: p.released_by_name,
  createdAt: p.created_at,
  extras: [{ label: 'Salary month', value: p.salary_month }],
})
