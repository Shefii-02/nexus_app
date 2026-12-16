// src/theme/theme.ts
// App-wide light / dark / system theme. The choice is stored in localStorage and
// applied to <html> as `data-theme` ("light" | "dark") plus a `dark` class, so
// both the Tailwind pages and the chat module follow it.
import { useCallback, useEffect, useState } from 'react'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

const KEY = 'nexus-theme'
const THEME_EVENT = 'nexus-theme-change'

export const getStoredMode = (): ThemeMode => {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'light' || v === 'dark' || v === 'system') return v
  } catch { /* storage blocked */ }
  return 'system'
}

const systemPrefersDark = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches

export const resolveTheme = (mode: ThemeMode): ResolvedTheme =>
  mode === 'system' ? (systemPrefersDark() ? 'dark' : 'light') : mode

export const applyTheme = (mode: ThemeMode): ResolvedTheme => {
  const resolved = resolveTheme(mode)
  const root = document.documentElement
  root.dataset.theme = resolved
  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((m) => m.setAttribute('content', resolved === 'dark' ? '#0b1120' : '#0f172a'))
  return resolved
}

export const setThemeMode = (mode: ThemeMode) => {
  try { localStorage.setItem(KEY, mode) } catch { /* ignore */ }
  applyTheme(mode)
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: mode }))
}

/** call once before the first render so the page never flashes the wrong theme */
export const initTheme = () => {
  applyTheme(getStoredMode())
  window
    .matchMedia?.('(prefers-color-scheme: dark)')
    .addEventListener?.('change', () => {
      if (getStoredMode() === 'system') {
        applyTheme('system')
        window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: 'system' }))
      }
    })
}

export function useTheme() {
  const [mode, setMode] = useState<ThemeMode>(getStoredMode)
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveTheme(getStoredMode()))

  useEffect(() => {
    const sync = () => {
      const m = getStoredMode()
      setMode(m)
      setResolved(resolveTheme(m))
    }
    window.addEventListener(THEME_EVENT, sync)
    window.addEventListener('storage', sync) // other tabs
    return () => {
      window.removeEventListener(THEME_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const set = useCallback((m: ThemeMode) => setThemeMode(m), [])
  return { mode, resolved, setMode: set }
}
