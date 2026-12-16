const TOKEN_KEY = 'nexus_admin_jwt_token'
const REFRESH_TOKEN_KEY = 'nexus_admin_refresh_token'

export const setToken = (token: string) => {
  localStorage.setItem(TOKEN_KEY, token)
}

export const getToken = () => localStorage.getItem(TOKEN_KEY)

export const clearToken = () => {
  localStorage.removeItem(TOKEN_KEY)
}

export const setRefreshToken = (token: string) => {
  localStorage.setItem(REFRESH_TOKEN_KEY, token)
}

export const getRefreshToken = () => localStorage.getItem(REFRESH_TOKEN_KEY)

export const clearRefreshToken = () => {
  localStorage.removeItem(REFRESH_TOKEN_KEY)
}

export const clearAllTokens = () => {
  clearToken()
  clearRefreshToken()
}


// ── "Login as staff" (admin impersonation) ─────────────────────────────────
const IMPERSONATOR_KEY = 'nexus_admin_impersonator'

export interface ImpersonatorSession {
  token: string
  refreshToken: string | null
  adminName: string
  targetName: string
}

export const getImpersonator = (): ImpersonatorSession | null => {
  try {
    const raw = localStorage.getItem(IMPERSONATOR_KEY)
    return raw ? (JSON.parse(raw) as ImpersonatorSession) : null
  } catch {
    return null
  }
}

export const setImpersonator = (s: ImpersonatorSession) => localStorage.setItem(IMPERSONATOR_KEY, JSON.stringify(s))

export const clearImpersonator = () => localStorage.removeItem(IMPERSONATOR_KEY)
