import { useEffect, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import PageHeader from '../../components/PageHeader'
import Button from '../../components/Button'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { fetchProfile, logout } from '../auth/authSlice'
import ThemeToggle from '../../theme/ThemeToggle'
import PermissionMatrix from '../role/PermissionMatrix'
import { usePermissions } from '../role/roleHooks'
import { useRefreshPermissions } from '../../hooks/useRefreshPermissions'
import { formatDateTime } from '../../utils/dateTime'
import { profileService } from './profileService'
import { getInitials } from '../conversations/utils'

const errorOf = (e: any, fallback: string) => {
  const errors = e?.response?.data?.errors ?? e?.response?.data?.data
  const first = errors && typeof errors === 'object' ? (Object.values(errors)[0] as string[] | undefined)?.[0] : undefined
  return first ?? e?.response?.data?.message ?? fallback
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="flex flex-col gap-1 text-sm text-slate-600">
    {label}
    {children}
  </label>
)

const input = 'rounded border border-slate-300 p-2 text-slate-900 disabled:bg-slate-50'

const ProfilePage = () => {
  const dispatch = useAppDispatch()
  const user = useAppSelector((s) => s.auth.user) as any

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [removeAvatar, setRemoveAvatar] = useState(false)
  const [showPerms, setShowPerms] = useState(false)
  const { data: allPermissions } = usePermissions()
  const permissions = useRefreshPermissions()
  const [preview, setPreview] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [changing, setChanging] = useState(false)

  // fill the form once the profile is loaded
  useEffect(() => {
    if (!user) return
    setName(user.name ?? '')
    setEmail(user.email ?? '')
    setPhone(user.phone ?? '')
  }, [user?.id, user?.name, user?.email, user?.phone])

  const dirty =
    !!user && (name !== (user.name ?? '') || email !== (user.email ?? '') || phone !== (user.phone ?? '') || !!avatarFile || removeAvatar)

  const pickAvatar = (file?: File | null) => {
    if (!file) return
    setAvatarFile(file)
    setRemoveAvatar(false)
    setPreview(URL.createObjectURL(file))
  }

  const save = async () => {
    setSaving(true)
    try {
      const form = new FormData()
      form.append('name', name.trim())
      form.append('email', email.trim())
      form.append('phone', phone.trim())
      if (avatarFile) form.append('avatar', avatarFile)
      else if (removeAvatar) form.append('remove_avatar', '1')

      await profileService.update(form)
      await dispatch(fetchProfile())
      setAvatarFile(null)
      setPreview(null)
      setRemoveAvatar(false)
      toast.success('Profile updated')
    } catch (e) {
      toast.error(errorOf(e, 'Could not update your profile'))
    } finally {
      setSaving(false)
    }
  }

  // put every field back to what is saved
  const reset = () => {
    setName(user?.name ?? '')
    setEmail(user?.email ?? '')
    setPhone(user?.phone ?? '')
    setAvatarFile(null)
    setPreview(null)
    setRemoveAvatar(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  const changePassword = async () => {
    if (next !== confirm) return toast.error('New password and confirmation do not match')
    setChanging(true)
    try {
      await profileService.changePassword({ current_password: current, password: next, password_confirmation: confirm })
      setCurrent(''); setNext(''); setConfirm('')
      toast.success('Password changed')
    } catch (e) {
      toast.error(errorOf(e, 'Could not change your password'))
    } finally {
      setChanging(false)
    }
  }

  if (!user) return <div className="p-6">Loading...</div>

  const avatar = removeAvatar ? null : preview ?? user.avatar
  const permissionNames: string[] = user.permission_names ?? []
  const roles: string[] = Array.isArray(user.roles) ? user.roles : []

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="My Profile" subtitle="Manage your own account details" />

      {/* SUMMARY */}
      <div className="flex flex-wrap items-center gap-5 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-600 p-6 text-white shadow-sm">
        {avatar ? (
          <img src={avatar} alt="" className="h-20 w-20 rounded-full object-cover ring-2 ring-white/40" />
        ) : (
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/20 text-2xl font-semibold">
            {getInitials(user.name)}
          </span>
        )}
        <div>
          <h2 className="text-xl font-semibold">{user.name}</h2>
          <p className="text-sm opacity-80">{user.email || user.phone}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs capitalize">{user.acc_type}</span>
            {roles.map((r) => (
              <span key={r} className="rounded-full bg-white/10 px-3 py-0.5 text-xs capitalize">{r}</span>
            ))}
            {user.status && <span className="rounded-full bg-green-500/30 px-3 py-0.5 text-xs capitalize">{user.status}</span>}
          </div>
        </div>
      </div>

      {/* DETAILS */}
      <div className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
        <h3 className="text-lg font-semibold">Personal details</h3>

        <div className="flex items-center gap-4">
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickAvatar(e.target.files?.[0])} />
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            {avatarFile ? 'Change photo' : 'Upload photo'}
          </Button>
          {!removeAvatar && (
            <Button variant="outline" onClick={() => { setRemoveAvatar(true); setAvatarFile(null); setPreview(null) }}>
              Remove photo
            </Button>
          )}
          {avatarFile && <span className="text-sm text-slate-500">{avatarFile.name}</span>}
          {removeAvatar && <span className="text-sm text-amber-600">Photo will be removed when you save</span>}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Full name">
            <input value={name} onChange={(e) => setName(e.target.value)} className={input} />
          </Field>
          <Field label="Email">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
          </Field>
          <Field label="Mobile">
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className={input} />
          </Field>
          <Field label="Account type">
            <input value={user.acc_type ?? ''} disabled className={`${input} capitalize`} />
          </Field>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={!dirty || saving} onClick={reset}>
            Reset
          </Button>
          <Button loading={saving} disabled={!dirty || !name.trim()} onClick={save}>Save changes</Button>
        </div>
      </div>

      {/* PERMISSIONS */}
      <div className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">My role & permissions</h3>
            <p className="text-sm text-slate-500">
              {user.acc_type === 'admin'
                ? 'Admins have every permission by default.'
                : `${permissionNames.length} permission${permissionNames.length === 1 ? '' : 's'} from your role${roles.length > 1 ? 's' : ''}.`}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" loading={permissions.busy} onClick={() => permissions.refresh()}>↻ Refresh permissions</Button>
            <Button variant="secondary" onClick={() => setShowPerms((v) => !v)}>{showPerms ? 'Hide details' : 'View details'}</Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {roles.map((r) => (
            <span key={r} className="rounded-full bg-slate-100 px-3 py-1 text-sm capitalize text-slate-700">{r}</span>
          ))}
          {roles.length === 0 && <span className="text-sm text-slate-400">No role assigned</span>}
        </div>

        {showPerms && allPermissions && <PermissionMatrix permissions={allPermissions} value={permissionNames} disabled />}
      </div>

      {/* APPEARANCE */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-6 shadow-sm">
        <div>
          <h3 className="text-lg font-semibold">Appearance</h3>
          <p className="text-sm text-slate-500">Light, dark, or follow your device.</p>
        </div>
        <ThemeToggle />
      </div>

      {/* PASSWORD */}
      <div className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
        <h3 className="text-lg font-semibold">Change password</h3>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Current password">
            <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" className={input} />
          </Field>
          <Field label="New password (min 8 characters)">
            <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" className={input} />
          </Field>
          <Field label="Confirm new password">
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" className={input} />
          </Field>
        </div>
        <div className="flex justify-end">
          <Button loading={changing} disabled={!current || next.length < 8 || !confirm} onClick={changePassword}>
            Update password
          </Button>
        </div>
      </div>

      {/* ACCOUNT */}
      <div className="space-y-3 rounded-2xl bg-white p-6 shadow-sm">
        <h3 className="text-lg font-semibold">Account</h3>
        <div className="grid gap-x-8 text-sm md:grid-cols-2">
          <div className="flex justify-between border-b border-slate-100 py-2"><span className="text-slate-500">Member since</span><span className="font-medium">{user.created_at ? formatDateTime(user.created_at) : '—'}</span></div>
          <div className="flex justify-between border-b border-slate-100 py-2"><span className="text-slate-500">Last active</span><span className="font-medium">{user.last_active ? formatDateTime(user.last_active) : '—'}</span></div>
          <div className="flex justify-between border-b border-slate-100 py-2"><span className="text-slate-500">Account type</span><span className="font-medium capitalize">{user.acc_type}</span></div>
          <div className="flex justify-between border-b border-slate-100 py-2"><span className="text-slate-500">Status</span><span className="font-medium capitalize">{user.status ?? '—'}</span></div>
        </div>
        <div className="flex justify-end">
          <Button variant="danger" onClick={() => dispatch(logout())}>Sign out</Button>
        </div>
      </div>
    </div>
  )
}

export default ProfilePage
