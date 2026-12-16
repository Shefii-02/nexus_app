import { useNavigate, useParams } from 'react-router-dom'
import { useRole, useUpdateRole } from '../roleHooks'
import PageHeader from '../../../components/PageHeader'
import RoleEditor from '../RoleEditor'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'

const EditRolePage = () => {
  const { id } = useParams()
  const roleId = Number(id)

  const navigate = useNavigate()
  const { data, isLoading } = useRole(roleId)
  const updateRole = useUpdateRole()

  if (isLoading || !data) return <div className="p-6">Loading...</div>

  return (
    <div className="space-y-6">
      <PageHeader title={`Edit ${data.name}`} subtitle="Change what this role can do" onBack={() => navigate('/roles')} />

      <RoleEditor
        initialName={data.name}
        initialPermissions={data.permissions.map((p) => p.name)}
        saving={updateRole.isPending}
        onSubmit={(payload) =>
          handleMutationWithToast({
            action: () => updateRole.mutateAsync({ id: roleId, payload }),
            loadingMessage: 'Updating role...',
            successMessage: 'Role updated',
            navigate,
            redirect: '/roles',
          })
        }
      />
    </div>
  )
}

export default EditRolePage
