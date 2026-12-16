import { useNavigate } from 'react-router-dom'
import PageHeader from '../../../components/PageHeader'
import RoleEditor from '../RoleEditor'
import { useCreateRole } from '../roleHooks'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'

const CreateRolePage = () => {
  const navigate = useNavigate()
  const createRole = useCreateRole()

  return (
    <div className="space-y-6">
      <PageHeader title="Create Role" subtitle="Choose what people with this role can do" onBack={() => navigate('/roles')} />

      <RoleEditor
        saving={createRole.isPending}
        onSubmit={(data) =>
          handleMutationWithToast({
            action: () => createRole.mutateAsync(data),
            loadingMessage: 'Creating role...',
            successMessage: 'Role created',
            navigate,
            redirect: '/roles',
          })
        }
      />
    </div>
  )
}

export default CreateRolePage
