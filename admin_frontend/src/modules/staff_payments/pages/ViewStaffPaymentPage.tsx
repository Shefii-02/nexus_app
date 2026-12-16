import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import PaymentDetailLayout from '../../../components/payments/PaymentDetailLayout'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'
import {
  useDeleteStaffPayment,
  useReleaseStaffPayment,
  useStaffPayment,
  useStaffPayments,
} from '../staffPaymentHooks'
import { normStaffPayment } from '../normalize'

const ViewStaffPaymentPage = () => {
  const { id } = useParams()
  const paymentId = Number(id)
  const navigate = useNavigate()

  const { data, isLoading } = useStaffPayment(paymentId)
  // every payment to this staff member, for the history table and totals
  const { data: all } = useStaffPayments(
    { staff_id: data?.staff_id ?? data?.staff?.id, per_page: 500 },
    !!data
  )
  const remove = useDeleteStaffPayment()
  const release = useReleaseStaffPayment()

  const payment = useMemo(() => (data ? normStaffPayment(data) : null), [data])
  const history = useMemo(
    () => (all?.data ?? []).map(normStaffPayment).sort((a, b) => b.id - a.id),
    [all]
  )

  if (isLoading) return <div className="p-6">Loading...</div>
  if (!payment) return <div className="p-6">Payment not found</div>

  return (
    <PaymentDetailLayout
      title="Staff Payment"
      personLabel="Staff"
      payment={payment}
      history={history.length ? history : [payment]}
      releasing={release.isPending}
      onBack={() => navigate('/staff-payments')}
      onEdit={() => navigate(`/staff-payments/${paymentId}/edit`)}
      onOpenPerson={payment.person.id ? () => navigate(`/staff/${payment.person.id}`) : undefined}
      onOpenPayment={(pid) => navigate(`/staff-payments/${pid}/show`)}
      onDelete={() =>
        handleMutationWithToast({
          action: () => remove.mutateAsync(paymentId),
          loadingMessage: 'Deleting payment...',
          successMessage: 'Payment deleted successfully',
          redirect: '/staff-payments',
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

export default ViewStaffPaymentPage
