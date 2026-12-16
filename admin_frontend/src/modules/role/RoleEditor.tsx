import { useEffect, useState } from 'react'
import Button from '../../components/Button'
import PermissionMatrix from './PermissionMatrix'
import { usePermissions } from './roleHooks'

const BUILT_IN = ['admin', 'staff', 'teacher', 'student']

interface Props {
  initialName?: string
  initialPermissions?: string[]
  saving?: boolean
  onSubmit: (data: { name: string; permissions: string[] }) => void
}

/** name + permission grid, shared by the create and edit pages */
const RoleEditor = ({ initialName = '', initialPermissions = [], saving, onSubmit }: Props) => {
  const { data: permissions, isLoading, isError } = usePermissions()
  const [name, setName] = useState(initialName)
  const [selected, setSelected] = useState<string[]>(initialPermissions)

  useEffect(() => { setName(initialName) }, [initialName])
  useEffect(() => { setSelected(initialPermissions) }, [initialPermissions.join('|')])

  const builtIn = BUILT_IN.includes(initialName)
  // the admin role always has every permission
  const isAdminRole = initialName === 'admin'

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <label className="flex max-w-md flex-col gap-1 text-sm text-slate-600">
          Role name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={builtIn}
            placeholder="e.g. accountant"
            className="rounded border border-slate-300 p-2 text-slate-900 disabled:bg-slate-50"
          />
          {builtIn && <span className="text-xs text-slate-400">Built-in role names can't be changed, but their permissions can.</span>}
        </label>
      </div>

      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Permissions</h3>
        {isLoading ? (
          <p className="text-sm text-slate-500">Loading permissions...</p>
        ) : isError || !permissions?.length ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            No permissions found. They are created by the permission seeder — run{' '}
            <code className="rounded bg-white px-1">php artisan db:seed --class=PermissionSeeder</code> on the server, then reload.
          </div>
        ) : (
          <>
            {isAdminRole && (
              <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">
                Admin has every permission by default, including new ones added later. This can't be changed.
              </p>
            )}
            <PermissionMatrix
              permissions={permissions}
              value={isAdminRole ? permissions.map((p) => p.name) : selected}
              onChange={isAdminRole ? undefined : setSelected}
              disabled={isAdminRole}
            />
          </>
        )}
      </div>

      <div className="flex justify-end">
        <Button loading={saving} disabled={!name.trim() || isAdminRole} onClick={() => onSubmit({ name: name.trim(), permissions: selected })}>
          Save role
        </Button>
      </div>
    </div>
  )
}

export default RoleEditor
