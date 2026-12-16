import { useMemo } from 'react'
import { useRoles } from '../role/roleHooks'
import { StaffFormConfig } from './staffFormConfig'

// roles a staff account can hold (the built-in admin / student / teacher roles are not offered)
const HIDDEN = ['admin', 'student', 'teacher']

/** StaffFormConfig with the Role select filled from the roles list ("staff" always first) */
export function useStaffFormConfig() {
  const { data } = useRoles({ per_page: 200 })

  return useMemo(() => {
    const names = (data?.data ?? []).map((r) => r.name).filter((n) => !HIDDEN.includes(n))
    const unique = ['staff', ...names.filter((n) => n !== 'staff')]
    const options = unique.map((n) => ({ label: n.charAt(0).toUpperCase() + n.slice(1).replace(/_/g, ' '), value: n }))

    return StaffFormConfig.map((f) => (f.name === 'role' ? { ...f, options } : f))
  }, [data])
}
