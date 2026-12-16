import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import { useAppDispatch } from '../store/hooks'
import { fetchProfile } from '../modules/auth/authSlice'

const MIN_GAP_MS = 60_000

/**
 * Re-reads the signed-in user (roles + permissions) so changes an admin made to a role
 * apply without logging out. `refresh()` is for a button; `useAutoRefresh()` does it when
 * the tab regains focus (at most once a minute).
 */
export function useRefreshPermissions() {
  const dispatch = useAppDispatch()
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(
    async (notify = true) => {
      setBusy(true)
      try {
        await dispatch(fetchProfile()).unwrap()
        if (notify) toast.success('Permissions refreshed')
      } catch {
        if (notify) toast.error('Could not refresh permissions')
      } finally {
        setBusy(false)
      }
    },
    [dispatch]
  )

  return { refresh, busy }
}

export function useAutoRefreshPermissions() {
  const { refresh } = useRefreshPermissions()
  const last = useRef(Date.now())

  useEffect(() => {
    const onFocus = () => {
      if (document.visibilityState === 'hidden' || Date.now() - last.current < MIN_GAP_MS) return
      last.current = Date.now()
      refresh(false)
    }

    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [refresh])
}
