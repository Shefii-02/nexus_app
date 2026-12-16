import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PaymentDetailLayout from '../../../components/payments/PaymentDetailLayout'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'
import {
  useDeleteTeacherPayment,
  useReleaseTeacherPayment,
  useTeacherPayment,
  useTeacherPayments,
} from '../teacherPaymentHooks'
import { normTeacherPayment } from '../normalize'

const ViewTeacherPaymentPage = () => {
  const { id } = useParams()
  const paymentId = Number(id)
  const navigate = useNavigate()

  const { data, isLoading } = useTeacherPayment(paymentId)
  // every payment to this teacher, for the history table and totals
  const { data: all } = useTeacherPayments({ teacher_id: data?.teacher_id, per_page: 500 }, !!data)
  const remove = useDeleteTeacherPayment()
  const release = useReleaseTeacherPayment()

  const payment = useMemo(() => (data ? normTeacherPayment(data) : null), [data])
  const history = useMemo(
    () => (all?.data ?? []).map(normTeacherPayment).sort((a, b) => b.id - a.id),
    [all]
  )

  if (isLoading) return <div className="p-6">Loading...</div>
  if (!payment) return <div className="p-6">Payment not found</div>

  return (
    <PaymentDetailLayout
      title="Teacher Payment"
      personLabel="Teacher"
      payment={payment}
      history={history.length ? history : [payment]}
      releasing={release.isPending}
      onBack={() => navigate('/teacher-payments')}
      onEdit={() => navigate(`/teacher-payments/${paymentId}/edit`)}
      onOpenPerson={payment.person.id ? () => navigate(`/teachers/${payment.person.id}`) : undefined}
      onOpenPayment={(pid) => navigate(`/teacher-payments/${pid}/show`)}
      onDelete={() =>
        handleMutationWithToast({
          action: () => remove.mutateAsync(paymentId),
          loadingMessage: 'Deleting payment...',
          successMessage: 'Payment deleted successfully',
          redirect: '/teacher-payments',
          navigate,
        })
      }
      onRelease={(method, txn) =>
        handleMutationWithToast({
          action: () =>
            release.mutateAsync({ id: paymentId, payment_method: method, transaction_no: txn || undefined }),
          loadingMessage: 'Releasing payment...',
          successMessage: 'Payment released',
        })
      }
    />
  )
}

export default ViewTeacherPaymentPage
