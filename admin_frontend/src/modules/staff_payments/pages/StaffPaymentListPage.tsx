import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import PaymentListLayout from '../../../components/payments/PaymentListLayout'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'
import { useDeleteStaffPayment, useStaffPayments } from '../staffPaymentHooks'
import { normStaffPayment } from '../normalize'

const StaffPaymentListPage = () => {
  const navigate = useNavigate()

  // load everything once; search, filters, cards and paging happen in the page
  const { data, isLoading } = useStaffPayments({ per_page: 2000 })
  const remove = useDeleteStaffPayment()

  const items = useMemo(() => (data?.data ?? []).map(normStaffPayment), [data])

  return (
    <PaymentListLayout
      title="Staff Payments"
      subtitle="Manage staff salary and payment records"
      personLabel="Staff"
      createLabel="+ New Payment"
      items={items}
      loading={isLoading}
      onCreate={() => navigate('/staff-payments/create')}
      onView={(id) => navigate(`/staff-payments/${id}/show`)}
      onEdit={(id) => navigate(`/staff-payments/${id}/edit`)}
      onDelete={(id) =>
        handleMutationWithToast({
          action: () => remove.mutateAsync(id),
          loadingMessage: 'Deleting payment...',
          successMessage: 'Payment deleted successfully',
        })
      }
    />
  )
}

export default StaffPaymentListPage
