interface PaginationProps {
  page: number
  lastPage?: number
  total?: number
  onChange: (page: number) => void
}

const Pagination = ({ page, lastPage = 1, total, onChange }: PaginationProps) => {
  if (lastPage <= 1) return null

  const btn =
    'rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white'

  return (
    <div className="flex items-center justify-between rounded-xl bg-white p-3 shadow-sm">
      <span className="text-sm text-slate-600">
        Page {page} of {lastPage}
        {total !== undefined ? ` · ${total} records` : ''}
      </span>
      <div className="flex gap-2">
        <button type="button" className={btn} disabled={page <= 1} onClick={() => onChange(1)}>
          First
        </button>
        <button type="button" className={btn} disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Previous
        </button>
        <button type="button" className={btn} disabled={page >= lastPage} onClick={() => onChange(page + 1)}>
          Next
        </button>
        <button type="button" className={btn} disabled={page >= lastPage} onClick={() => onChange(lastPage)}>
          Last
        </button>
      </div>
    </div>
  )
}

export default Pagination
