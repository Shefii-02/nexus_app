import { useAppSelector } from '../store/hooks'
import { permissionForPath, userCan, type Need } from '../auth/permissions'

/** can(need) for a permission name, canOpen(path) for a menu link or route */
export function usePermission() {
  const user = useAppSelector((s) => s.auth.user) as any

  return {
    can: (need: Need) => userCan(user, need),
    canOpen: (path: string) => userCan(user, permissionForPath(path)),
  }
}
