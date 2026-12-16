import { useTheme, type ThemeMode } from './theme'

const OPTIONS: { value: ThemeMode; label: string; icon: string }[] = [
  { value: 'light', label: 'Light', icon: '☀️' },
  { value: 'dark', label: 'Dark', icon: '🌙' },
  { value: 'system', label: 'System', icon: '💻' },
]

const ThemeToggle = () => {
  const { mode, setMode } = useTheme()

  return (
    <div className="theme-toggle" role="radiogroup" aria-label="Theme">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={mode === o.value}
          title={o.label}
          className={mode === o.value ? 'active' : ''}
          onClick={() => setMode(o.value)}
        >
          <span aria-hidden>{o.icon}</span>
          <span className="theme-toggle-label">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

export default ThemeToggle
