import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useDeleteRole, usePermissions, useRole } from '../roleHooks'
import PageHeader from '../../../components/PageHeader'
import Button from '../../../components/Button'
import ConfirmModal from '../../../components/ConfirmModal'
import PermissionMatrix from '../PermissionMatrix'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'

const BUILT_IN = ['admin', 'staff', 'teacher', 'student']

const RoleViewPage = () => {
  const { id } = useParams()
  const roleId = Number(id)
  const navigate = useNavigate()

  const { data, isLoading } = useRole(roleId)
  const { data: all } = usePermissions()
  const deleteRole = useDeleteRole()
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (isLoading || !data) return <div className="p-6">Loading...</div>

  const have = data.permissions.map((p) => p.name)
  const builtIn = BUILT_IN.includes(data.name)

  return (
    <div className="space-y-6">
      <PageHeader
        title={data.name}
        subtitle="Role permissions"
        onBack={() => navigate('/roles')}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(`/roles/${roleId}/edit`)}>Edit</Button>
            {!builtIn && <Button variant="danger" onClick={() => setConfirmOpen(true)}>Delete</Button>}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Permissions</p>
          <p className="mt-1 text-xl font-semibold">{have.length}<span className="text-sm font-normal text-slate-400"> / {all?.length ?? '—'}</span></p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">People with this role</p>
          <p className="mt-1 text-xl font-semibold">{data.users_count ?? 0}</p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Type</p>
          <p className="mt-1 text-xl font-semibold">{builtIn ? 'Built-in' : 'Custom'}</p>
        </div>
      </div>

      {data.name === 'admin' && (
        <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">Admin accounts can always open every page, whatever is ticked here.</p>
      )}

      <PermissionMatrix permissions={all ?? data.permissions} value={have} disabled />

      <ConfirmModal
        open={confirmOpen}
        title="Delete Role?"
        message={(data.users_count ?? 0) > 0 ? `${data.users_count} people have this role and will lose its permissions.` : 'This cannot be undone'}
        confirmText="Delete"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() =>
          handleMutationWithToast({
            action: () => deleteRole.mutateAsync(roleId),
            successMessage: 'Role deleted',
            navigate,
            redirect: '/roles',
          })
        }
      />
    </div>
  )
}

export default RoleViewPage
