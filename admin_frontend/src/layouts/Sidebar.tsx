import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { usePermission } from '../hooks/usePermission'

type NavChild = {
  label: string
  path: string
}

type NavItem =
  | { label: string; path: string }
  | { label: string; children: NavChild[] }

type NavSection = {
  title: string
  items: NavItem[]
}

const isGroup = (item: NavItem): item is { label: string; children: NavChild[] } =>
  'children' in item

interface Props {
  sections: NavSection[]
  user: any
  onNavigate?: () => void
}

const Sidebar = ({ sections, user, onNavigate }: Props) => {
  const location = useLocation()
  const { canOpen } = usePermission()
  const isActive = (path: string) => location.pathname === path

  // the group that holds the current page starts open; others start collapsed
  const activeGroup =
    sections
      .flatMap((s) => s.items)
      .find((i) => isGroup(i) && i.children.some((c) => c.path === location.pathname))?.label ?? null
  const [openGroup, setOpenGroup] = useState<string | null>(activeGroup)

  // hide what the user's role has no permission for
  const visible = sections
    .map((section) => ({
      ...section,
      items: section.items
        .map((item) =>
          isGroup(item) ? { ...item, children: item.children.filter((c) => canOpen(c.path)) } : item
        )
        .filter((item) => (isGroup(item) ? item.children.length > 0 : canOpen(item.path))),
    }))
    .filter((section) => section.items.length > 0)

  return (
    <nav className="space-y-6">
      {visible.map((section) => (
        <div key={section.title}>
          <p className="mb-3 text-xs uppercase tracking-[0.24em] text-slate-400">
            {section.title}
          </p>

          <div className="space-y-1">
            {section.items
              .filter((item) => item.label !== 'Staff' || user?.acc_type === 'admin')
              .map((item) =>
                isGroup(item) ? (
                  <div key={item.label}>
                    <button
                      onClick={() =>
                        setOpenGroup(openGroup === item.label ? null : item.label)
                      }
                      aria-expanded={openGroup === item.label}
                      className={`flex w-full items-center justify-between rounded-lg px-4 py-2 text-left text-sm font-medium text-slate-800 hover:bg-slate-100 ${
                        openGroup === item.label ? 'bg-slate-100' : ''
                      }`}
                    >
                      {item.label}
                      <ChevronDown
                        size={16}
                        className={`text-slate-500 transition-transform duration-200 ${
                          openGroup === item.label ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {openGroup === item.label && (
                      <div className="mt-1 space-y-1 rounded-lg bg-gray-100 p-1">
                        {item.children.map((sub) => (
                          <Link
                            key={sub.path}
                            to={sub.path}
                            onClick={onNavigate}
                            className={`block rounded-md px-3 py-2 text-sm ${
                              isActive(sub.path)
                                ? 'bg-gray-300 font-medium text-slate-900'
                                : 'text-slate-600 hover:bg-gray-200'
                            }`}
                          >
                            {sub.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={onNavigate}
                    className={`block px-4 py-2 rounded-lg text-sm ${
                      isActive(item.path)
                        ? 'bg-black text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              )}
          </div>
        </div>
      ))}
    </nav>
  )
}

export default Sidebar