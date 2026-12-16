import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import PaymentListLayout from '../../../components/payments/PaymentListLayout'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'
import { useDeleteTeacherPayment, useTeacherPayments } from '../teacherPaymentHooks'
import { normTeacherPayment } from '../normalize'

const TeacherPaymentListPage = () => {
  const navigate = useNavigate()

  // load everything once; search, filters, cards and paging happen in the page
  const { data, isLoading } = useTeacherPayments({ per_page: 2000 })
  const remove = useDeleteTeacherPayment()

  const items = useMemo(() => (data?.data ?? []).map(normTeacherPayment), [data])

  return (
    <PaymentListLayout
      title="Teacher Payments"
      subtitle="Manage teacher salary and payment records"
      personLabel="Teacher"
      createLabel="+ New Payment"
      items={items}
      loading={isLoading}
      onCreate={() => navigate('/teacher-payments/create')}
      onView={(id) => navigate(`/teacher-payments/${id}/show`)}
      onEdit={(id) => navigate(`/teacher-payments/${id}/edit`)}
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

export default TeacherPaymentListPage
