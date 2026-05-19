import { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react"

type Theme = "dark" | "light" | "system"

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
}

type ThemeProviderState = {
  theme: Theme
  setTheme: (theme: Theme) => void
  isTransitioning: boolean
}

const initialState: ThemeProviderState = {
  theme: "system",
  setTheme: () => null,
  isTransitioning: false,
}

const ThemeProviderContext = createContext<ThemeProviderState>(initialState)

// Debounce utility for theme changes
const debounce = (func: Function, wait: number) => {
  let timeout: NodeJS.Timeout
  return function executedFunction(...args: any[]) {
    const later = () => {
      clearTimeout(timeout)
      func(...args)
    }
    clearTimeout(timeout)
    timeout = setTimeout(later, wait)
  }
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
  storageKey = "hrms-ui-theme",
  ...props
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(() => {
    // Check if we're on the client side
    if (typeof window === 'undefined') return defaultTheme;
    
    // Get theme from localStorage or use default
    const storedTheme = localStorage.getItem(storageKey) as Theme;
    return storedTheme || defaultTheme;
  })

  const [isTransitioning, setIsTransitioning] = useState(false)

  // Optimized theme application with minimal DOM manipulation
  const applyTheme = useCallback((newTheme: Theme) => {
    const root = window.document.documentElement
    
    // Add theme-switching class to disable transitions during change
    root.classList.add('theme-switching')
    
    // Remove old theme classes
    root.classList.remove("light", "dark")
    
    let actualTheme: string
    if (newTheme === "system") {
      actualTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
    } else {
      actualTheme = newTheme
    }
    
    // Apply new theme
    root.classList.add(actualTheme)
    root.style.colorScheme = actualTheme
    
    // Remove theme-switching class and re-enable transitions
    requestAnimationFrame(() => {
      root.classList.remove('theme-switching')
    })
  }, [])

  // Debounced theme application
  const debouncedApplyTheme = useMemo(
    () => debounce(applyTheme, 16), // ~60fps
    [applyTheme]
  )

  useEffect(() => {
    const isPreInitialized = document.documentElement.getAttribute('data-theme-initialized') === 'true'
    
    if (isPreInitialized) {
      // Theme was already set by inline script, just ensure consistency
      debouncedApplyTheme(theme)
    } else {
      // Fallback initialization
      debouncedApplyTheme(theme)
    }
  }, [theme, debouncedApplyTheme])

  // Optimized setTheme with transition state management
  const setTheme = useCallback((newTheme: Theme) => {
    if (newTheme === theme) return
    
    setIsTransitioning(true)
    localStorage.setItem(storageKey, newTheme)
    setThemeState(newTheme)
    
    // Reset transition state after theme change
    setTimeout(() => {
      setIsTransitioning(false)
    }, 250)
  }, [theme, storageKey])

  const value = useMemo(() => ({
    theme,
    setTheme,
    isTransitioning,
  }), [theme, setTheme, isTransitioning])

  return (
    <ThemeProviderContext.Provider value={value} {...props}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext)

  if (context === undefined)
    throw new Error("useTheme must be used within a ThemeProvider")

  return context
}