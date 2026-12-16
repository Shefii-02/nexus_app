import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '../../../components/PageHeader'
import Button from '../../../components/Button'
import StatCards, { type StatCardDef } from '../../../components/StatCards'
import { useAppSelector } from '../../../store/hooks'
import { handleMutationWithToast } from '../../../utils/handleMutationWithToast'
import { useDeleteRole, usePermissions, useRoles } from '../roleHooks'
import RoleTable from './RoleTable'

const BUILT_IN = ['admin', 'staff', 'teacher', 'student']
type Card = 'all' | 'built' | 'custom'

const RoleListPage = () => {
  const navigate = useNavigate()
  const user = useAppSelector((state) => state.auth.user)

  const [search, setSearch] = useState('')
  const [card, setCard] = useState<Card>('all')

  const { data, isLoading } = useRoles({ per_page: 200 })
  const { data: permissions } = usePermissions()
  const deleteRole = useDeleteRole()

  const all = data?.data ?? []

  const roles = useMemo(() => {
    const q = search.trim().toLowerCase()
    return all
      .filter((r) => card === 'all' || (card === 'built' ? BUILT_IN.includes(r.name) : !BUILT_IN.includes(r.name)))
      .filter((r) => !q || r.name.toLowerCase().includes(q))
  }, [all, search, card])

  const cards: StatCardDef<Card>[] = [
    { key: 'all', label: 'Roles', value: all.length, sub: `${permissions?.length ?? 0} permissions available` },
    { key: 'built', label: 'Built-in', value: all.filter((r) => BUILT_IN.includes(r.name)).length },
    { key: 'custom', label: 'Custom', value: all.filter((r) => !BUILT_IN.includes(r.name)).length, tone: 'text-purple-600' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        subtitle="Decide which pages and actions each role can use"
        actions={user?.acc_type === 'admin' && <Button onClick={() => navigate('/roles/create')}>+ Create Role</Button>}
      />

      {!isLoading && permissions && permissions.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          No permissions exist yet. Run <code className="rounded bg-white px-1">php artisan db:seed --class=PermissionSeeder</code> on the server to create them.
        </div>
      )}

      <StatCards cards={cards} active={card} onSelect={setCard} className="grid-cols-1 sm:grid-cols-3" />

      <div className="rounded-xl bg-white p-4 shadow-sm">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search roles..."
          className="w-full rounded border p-2 md:w-80"
        />
      </div>

      <RoleTable
        roles={roles}
        loading={isLoading}
        total={permissions?.length ?? 0}
        onView={(id) => navigate(`/roles/${id}`)}
        onEdit={(id) => navigate(`/roles/${id}/edit`)}
        onDelete={(id) =>
          handleMutationWithToast({
            action: () => deleteRole.mutateAsync(id),
            loadingMessage: 'Deleting role...',
            successMessage: 'Role deleted successfully',
          })
        }
      />
    </div>
  )
}

export default RoleListPage
