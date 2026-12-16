import { useMemo } from 'react'
import type { Permission } from './roleService'

const ACTIONS = ['view', 'create', 'update', 'delete'] as const

const pretty = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

interface Props {
  permissions: Permission[]
  value: string[]
  onChange?: (next: string[]) => void
  disabled?: boolean
}

/** module × action grid; the module's other permissions (e.g. payment.admission) sit in the last column */
const PermissionMatrix = ({ permissions, value, onChange, disabled }: Props) => {
  const selected = useMemo(() => new Set(value), [value])
  const readOnly = disabled || !onChange

  const modules = useMemo(() => {
    const map = new Map<string, string[]>()
    permissions.forEach((p) => {
      const [mod] = p.name.split('.')
      map.set(mod, [...(map.get(mod) ?? []), p.name])
    })
    return [...map.entries()].map(([mod, names]) => ({
      mod,
      names,
      crud: ACTIONS.map((a) => names.find((n) => n === `${mod}.${a}`) ?? null),
      other: names.filter((n) => !ACTIONS.some((a) => n === `${mod}.${a}`)),
    }))
  }, [permissions])

  const set = (names: string[], on: boolean) => {
    if (readOnly) return
    const next = new Set(selected)
    names.forEach((n) => (on ? next.add(n) : next.delete(n)))
    onChange!([...next])
  }

  const all = permissions.map((p) => p.name)
  const colNames = (i: number) => modules.map((m) => m.crud[i]).filter(Boolean) as string[]

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-3 text-sm">
        <span className="text-slate-500">
          <strong className="text-slate-900">{value.length}</strong> of {all.length} permissions selected
        </span>
        {!readOnly && (
          <span className="flex gap-3">
            <button type="button" className="text-blue-600 hover:underline" onClick={() => set(all, true)}>Select all</button>
            <button type="button" className="text-slate-500 hover:underline" onClick={() => set(all, false)}>Clear</button>
          </span>
        )}
      </div>

      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-slate-600">
          <tr>
            <th className="p-3 font-medium">Module</th>
            {ACTIONS.map((a, i) => (
              <th key={a} className="p-3 text-center font-medium capitalize">
                {a}
                {!readOnly && (
                  <input
                    type="checkbox"
                    className="ml-2 align-middle"
                    title={`All ${a}`}
                    checked={colNames(i).length > 0 && colNames(i).every((n) => selected.has(n))}
                    onChange={(e) => set(colNames(i), e.target.checked)}
                  />
                )}
              </th>
            ))}
            <th className="p-3 font-medium">Other</th>
            {!readOnly && <th className="p-3 text-center font-medium">All</th>}
          </tr>
        </thead>
        <tbody>
          {modules.map(({ mod, names, crud, other }) => (
            <tr key={mod} className="border-t border-slate-100">
              <td className="p-3 font-medium">{pretty(mod)}</td>

              {crud.map((name, i) => (
                <td key={i} className="p-3 text-center">
                  {name ? (
                    <input
                      type="checkbox"
                      checked={selected.has(name)}
                      disabled={readOnly}
                      onChange={(e) => set([name], e.target.checked)}
                    />
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
              ))}

              <td className="p-3">
                <div className="flex flex-wrap gap-2">
                  {other.map((name) => (
                    <label key={name} className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${selected.has(name) ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500'}`}>
                      <input type="checkbox" checked={selected.has(name)} disabled={readOnly} onChange={(e) => set([name], e.target.checked)} />
                      {pretty(name.split('.')[1])}
                    </label>
                  ))}
                  {other.length === 0 && <span className="text-slate-300">—</span>}
                </div>
              </td>

              {!readOnly && (
                <td className="p-3 text-center">
                  <input
                    type="checkbox"
                    checked={names.every((n) => selected.has(n))}
                    onChange={(e) => set(names, e.target.checked)}
                  />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default PermissionMatrix
