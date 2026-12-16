import { useState } from 'react'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { logout } from '../modules/auth/authSlice'
import Sidebar from './Sidebar'
import Header from './Header'
import { Link, useLocation } from 'react-router-dom'
import { usePermission } from '../hooks/usePermission'
import { useAutoRefreshPermissions, useRefreshPermissions } from '../hooks/useRefreshPermissions'
import { navSections } from './navigation'
import ThemeToggle from '../theme/ThemeToggle'
import { useImpersonation } from '../modules/staff/useImpersonation'

const ProtectedLayout = ({ children }: { children: React.ReactNode }) => {
  const dispatch = useAppDispatch()
  const user = useAppSelector((state) => state.auth.user)

  const [menuOpen, setMenuOpen] = useState(false)
  const impersonation = useImpersonation()
  const { pathname } = useLocation()
  const { canOpen } = usePermission()
  const permissions = useRefreshPermissions()
  useAutoRefreshPermissions()

  return (
    <div className="min-h-screen flex bg-slate-50">

      {/* 🖥 DESKTOP SIDEBAR */}
      <aside className="hidden h-screen lg:block w-72 bg-white border-r p-6 overflow-auto">
        <Header />
        <Sidebar sections={navSections} user={user} />
      </aside>

      {/* 📱 MOBILE HEADER */}
      <div className="lg:hidden fixed top-0 left-0 right-0 bg-white border-b p-4 flex justify-between z-30">
        <h1 className="font-semibold">Nexus Admin</h1>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <button onClick={() => setMenuOpen(true)}>Menu</button>
        </div>
      </div>

      {/* 📱 MOBILE MENU */}
      {menuOpen && (
        <div className="fixed inset-0 bg-black/40 z-40">
          <div className="w-72 bg-white h-full p-6">
            <button onClick={() => setMenuOpen(false)}>Close</button>
            <Sidebar
              sections={navSections}
              user={user}
              onNavigate={() => setMenuOpen(false)}
            />
          </div>
        </div>
      )}

      {/* 🧠 MAIN */}
      <main className="flex-1 h-screen p-6 lg:p-8 mt-16 lg:mt-0 overflow-auto">

        {/* LOGIN-AS BANNER */}
        {impersonation.active && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <span>
              You are signed in as <strong>{impersonation.active.targetName}</strong> (from {impersonation.active.adminName}'s admin account).
            </span>
            <button onClick={impersonation.stop} className="rounded-lg bg-amber-600 px-3 py-1.5 text-white hover:bg-amber-700">
              Exit and return to my account
            </button>
          </div>
        )}

        {/* TOP BAR */}
        <div className="mb-6 flex justify-between items-center bg-white p-4 rounded-xl shadow-sm">
          <Link to="/profile" className="flex items-center gap-3 hover:opacity-80" title="My profile">
            {user?.avatar && <img src={user.avatar} alt="" className="h-10 w-10 rounded-full object-cover" />}
            <div>
              <p className="text-xs text-gray-500 uppercase">{user?.acc_type}</p>
              <h2 className="text-lg font-semibold">
                {/* Welcome back, */}
                {user?.name}
              </h2>
            </div>
          </Link>

          <div className="flex items-center gap-3">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => permissions.refresh()}
            disabled={permissions.busy}
            title="Reload your role and permissions"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-50"
          >
            {permissions.busy ? 'Refreshing...' : '↻ Permissions'}
          </button>
          <button
            onClick={() => dispatch(logout())}
            className="bg-black text-white px-4 py-2 rounded"
          >
            Logout
          </button>
          </div>
        </div>

        {user && !canOpen(pathname) ? (
          <div className="mx-auto max-w-md rounded-2xl bg-white p-10 text-center shadow-sm">
            <p className="text-5xl">🔒</p>
            <h2 className="mt-3 text-lg font-semibold">You don't have access to this page</h2>
            <p className="mt-1 text-sm text-slate-500">Your role doesn't include this permission. Ask an admin to update your role.</p>
            <Link to="/" className="mt-4 inline-block rounded-xl bg-black px-4 py-2 text-sm text-white">Go to dashboard</Link>
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  )
}

export default ProtectedLayout