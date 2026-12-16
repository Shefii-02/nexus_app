// Role-based permissions for the admin panel.
// Permissions are Spatie names like "teacher.view" granted through the user's roles
// (set up under Settings → Roles). Admin accounts can do everything.

export type Need = string | 'admin_only' | 'staff_or_admin' | null

/** first path segment → permission module */
const MODULES: Record<string, string> = {
  teachers: 'teacher',
  students: 'student',
  staff: 'staff',
  roles: 'role',
  courses: 'course',
  groups: 'group',
  announcements: 'announcement',
  notifications: 'notification',
  'teacher-payments': 'payment',
  'staff-payments': 'payment',
}

/** what a page needs; null = open to every signed-in user */
export function permissionForPath(path: string): Need {
  const clean = path.split('?')[0].replace(/\/+$/, '') || '/'
  if (clean === '/') return 'dashboard.view'

  const [, first, , third] = clean.split('/')
  const segments = clean.split('/').filter(Boolean)
  const last = segments[segments.length - 1]

  if (first === 'profile') return null
  if (first === 'otp-usage') return 'admin_only'
  if (first === 'reports') return 'staff_or_admin'
  if (first === 'chats') return 'chat.view'
  if (first === 'admissions') return 'payment.admission'
  if (first === 'renewals') return 'payment.renewal'
  if (first === 'payments') return segments[1] === 'transactions' ? 'payment.transactions' : 'payment.view'

  const module = MODULES[first]
  if (!module) return null

  // courses/:id/classes and courses/:id/materials have their own permissions
  if (first === 'courses' && third === 'classes') return 'class_link.view'
  if (first === 'courses' && third === 'materials') return 'class_material.view'

  if (last === 'create') return `${module}.create`
  if (last === 'edit') return `${module}.update`
  return `${module}.view`
}

interface Subject {
  acc_type?: string
  permission_names?: string[]
}

export function userCan(user: Subject | null | undefined, need: Need): boolean {
  if (!need) return true
  // profile still loading: show everything rather than an empty menu (the server decides what data you get)
  if (!user) return true
  if (user.acc_type === 'admin') return true
  if (need === 'admin_only') return false
  if (need === 'staff_or_admin') return user.acc_type === 'staff'
  // sessions from before permission names were sent keep working instead of locking people out
  if (!user.permission_names) return true
  return user.permission_names.includes(need)
}
