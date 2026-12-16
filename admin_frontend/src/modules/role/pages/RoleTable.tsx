import { useState } from 'react'
import { MoreVertical } from 'lucide-react'
import type { Role } from '../roleService'
import ConfirmModal from '../../../components/ConfirmModal'
import Dropdown from '../../../components/Dropdown'

const BUILT_IN = ['admin', 'staff', 'teacher', 'student']

interface Props {
  roles: Role[]
  loading: boolean
  total: number
  onEdit: (id: number) => void
  onView: (id: number) => void
  onDelete: (id: number) => void
}

const RoleTable = ({ roles, loading, total, onEdit, onView, onDelete }: Props) => {
  const [confirm, setConfirm] = useState<Role | null>(null)

  return (
    <>
      <div className="overflow-visible rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="p-3 text-left">Role</th>
              <th className="p-3 text-left">Permissions</th>
              <th className="p-3 text-left">People</th>
              <th className="p-3 text-left">Type</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="p-6 text-center text-slate-400">Loading...</td></tr>
            ) : roles.length === 0 ? (
              <tr><td colSpan={5} className="p-6 text-center text-slate-400">No roles found</td></tr>
            ) : (
              roles.map((role) => {
                const count = role.permissions?.length ?? 0
                const pct = total ? Math.round((count / total) * 100) : 0
                const builtIn = BUILT_IN.includes(role.name)

                return (
                  <tr key={role.id} className="cursor-pointer border-t hover:bg-gray-50" onClick={() => onView(role.id)}>
                    <td className="p-3 font-medium capitalize">{role.name}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-blue-500" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-slate-600">{count}{total ? ` / ${total}` : ''}</span>
                      </div>
                    </td>
                    <td className="p-3">{role.users_count ?? 0}</td>
                    <td className="p-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${builtIn ? 'bg-slate-100 text-slate-600' : 'bg-purple-100 text-purple-700'}`}>
                        {builtIn ? 'Built-in' : 'Custom'}
                      </span>
                    </td>
                    <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <Dropdown
                        trigger={<button className="rounded p-2 hover:bg-gray-100"><MoreVertical size={18} /></button>}
                        items={[
                          { label: 'View', onClick: () => onView(role.id) },
                          { label: 'Edit permissions', onClick: () => onEdit(role.id) },
                          ...(builtIn ? [] : [{ label: 'Delete', danger: true, onClick: () => setConfirm(role) }]),
                        ]}
                      />
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        open={confirm !== null}
        title="Delete Role?"
        message={(confirm?.users_count ?? 0) > 0 ? `${confirm?.users_count} people have this role and will lose its permissions.` : 'This cannot be undone.'}
        confirmText="Delete"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) onDelete(confirm.id)
          setConfirm(null)
        }}
      />
    </>
  )
}

export default RoleTable
