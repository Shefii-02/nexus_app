export interface StatCardDef<K extends string = string> {
  key: K
  label: string
  value: string | number
  sub?: string
  /** tailwind text colour for the number */
  tone?: string
}

interface Props<K extends string> {
  cards: StatCardDef<K>[]
  active?: K
  onSelect?: (key: K) => void
  className?: string
}

/** Row of tappable summary cards; the selected one is highlighted. */
function StatCards<K extends string>({ cards, active, onSelect, className = 'grid-cols-2 md:grid-cols-4' }: Props<K>) {
  return (
    <div className={`grid gap-3 ${className}`}>
      {cards.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={() => onSelect?.(c.key)}
          className={`rounded-xl border p-4 text-left shadow-sm transition ${
            active === c.key
              ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500'
              : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <div className="text-sm text-slate-600">{c.label}</div>
          <div className={`mt-1 text-2xl font-semibold ${c.tone ?? 'text-slate-900'}`}>{c.value}</div>
          {c.sub && <div className="text-xs text-slate-500">{c.sub}</div>}
        </button>
      ))}
    </div>
  )
}

export default StatCards
