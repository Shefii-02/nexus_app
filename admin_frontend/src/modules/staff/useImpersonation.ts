import { useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { fetchProfile } from '../auth/authSlice'
import { staffService } from './staffService'
import {
  clearImpersonator, getImpersonator, getRefreshToken, getToken,
  setImpersonator, setRefreshToken, setToken, clearRefreshToken,
} from '../../utils/storage'

/** admin signs in as a staff member (no password) and can return to their own session */
export function useImpersonation() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const admin = useAppSelector((s) => s.auth.user)

  const start = async (staffId: number, staffName: string) => {
    const adminToken = getToken()
    if (!adminToken) return

    try {
      const { data } = await staffService.impersonate(staffId)

      // keep the admin's own tokens so "Exit" can bring them back
      setImpersonator({
        token: adminToken,
        refreshToken: getRefreshToken(),
        adminName: admin?.name ?? 'Admin',
        targetName: staffName,
      })

      // the staff token has no refresh token; clearing ours stops the app from refreshing as the admin
      setToken(data.access_token)
      clearRefreshToken()

      await dispatch(fetchProfile())
      toast.success(`Signed in as ${staffName}`)
      navigate('/')
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? 'Could not log in as this staff member')
    }
  }

  const stop = async () => {
    const saved = getImpersonator()
    if (!saved) return

    setToken(saved.token)
    if (saved.refreshToken) setRefreshToken(saved.refreshToken)
    clearImpersonator()

    await dispatch(fetchProfile())
    navigate('/staff')
  }

  return { start, stop, active: getImpersonator() }
}
