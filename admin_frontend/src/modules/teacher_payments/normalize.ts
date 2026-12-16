import type { NormPayment } from '../../components/payments/types'
import type { TeacherPayment } from './teacherPaymentService'

export const normTeacherPayment = (p: TeacherPayment): NormPayment => ({
  id: p.id,
  person: {
    id: p.teacher?.id ?? p.teacher_id,
    name: p.teacher?.name ?? '',
    email: p.teacher?.email,
    phone: p.teacher?.phone,
    avatar: p.teacher?.avatar,
    meta: 'Teacher',
  },
  periodLabel: `${p.period_start} → ${p.period_end}`,
  monthKey: (p.payment_date || p.period_end || '').slice(0, 7),
  gross: Number(p.gross_amount ?? 0),
  bonus: 0,
  deduction: Number(p.deduction_amount ?? 0),
  deductionReason: p.deduction_reason,
  net: Number(p.amount ?? 0),
  method: p.payment_method,
  reference: p.payment_reference,
  transactionNo: p.transaction_no,
  date: p.payment_date,
  remarks: p.remarks,
  status: p.status,
  createdBy: p.created_by_name,
  releasedBy: p.released_by_name,
  createdAt: p.created_at,
  extras: [{ label: 'Total classes', value: p.total_classes }],
})
