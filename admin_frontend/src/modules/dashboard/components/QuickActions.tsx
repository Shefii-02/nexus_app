import { Link } from 'react-router-dom'
import { GraduationCap, PlusCircle, RefreshCw, UserPlus } from 'lucide-react'

const ACTIONS = [
  { label: 'Add course', icon: PlusCircle, href: '/courses/create' },
  { label: 'Add student', icon: UserPlus, href: '/students/create' },
  { label: 'Renewals due', icon: RefreshCw, href: '/renewals/due' },
  { label: 'Student list', icon: GraduationCap, href: '/students' },
]

const QuickActions = () => {
  return (
    <div className="font-body bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm">
      <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--muted)]">Shortcuts</p>
      <h3 className="font-display text-xl font-semibold text-[var(--ink)] mt-1 mb-4">Quick actions</h3>

      <div className="grid grid-cols-2 gap-3">
        {ACTIONS.map(({ label, icon: Icon, href }) => (
          <Link
            key={label}
            to={href}
            className="group flex flex-col items-start gap-2 rounded-xl border border-[var(--border)] p-3 hover:border-[var(--ink)] hover:bg-[var(--paper)] transition-colors"
          >
            <Icon size={18} className="text-[var(--ink)]" strokeWidth={1.75} />
            <span className="text-sm font-medium text-[var(--text)] group-hover:text-[var(--ink)]">{label}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}

export default QuickActions