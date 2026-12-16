import apiClient from '../../services/apiClient'

export interface Renewal {
  id: number
  admission_id: number
  student: string | null
  student_id: number
  student_detail: { id?: number; name?: string; phone?: string; email?: string }
  course: string | null
  course_id: number
  course_detail: { id?: number; name?: string; code?: string; fee_type?: string }
  current_expiry_date?: string | null
  renewal_from?: string | null
  renewal_to?: string | null
  amount: number | string
  discount_amount: number | string
  final_amount: number | string
  status: 'pending' | 'paid' | 'expired' | string
  is_overdue: boolean
  /** negative = days past the current expiry */
  days_to_expiry?: number | null
  admission_status?: string | null
  paid_at?: string | null
  remarks?: string | null
  created_at?: string
}

export const RenewalService = {
  getAll: (params?: any) => apiClient.get('/payments/renewals', { params }),

  renewalDue: (params?: any) => apiClient.get('/payments/renewals/due', { params }),

  renewalHistory: (params?: any) => apiClient.get('/payments/renewals', { params }),

  markPaid: (id: number, payment_method: string) =>
    apiClient.post(`/payments/renewals/${id}/mark-paid`, { payment_method }),
}
