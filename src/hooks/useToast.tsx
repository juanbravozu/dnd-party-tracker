import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import ToastViewport from '../components/shared/Toast'

export type ToastVariant = 'info' | 'success' | 'warning' | 'error'
export type ToastPosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right'
export type ToastDuration = 'short' | 'medium' | 'long' | 'persistent'

export interface ToastOptions {
  message: string
  title?: string
  variant?: ToastVariant
  position?: ToastPosition
  duration?: ToastDuration
}

export interface ToastItem extends Required<Pick<ToastOptions, 'message' | 'variant' | 'position' | 'duration'>> {
  id: string
  title?: string
}

// Auto-dismiss timing per duration preset — 'persistent' never auto-dismisses, only the X button clears it.
export const TOAST_DURATIONS_MS: Record<Exclude<ToastDuration, 'persistent'>, number> = {
  short: 2500,
  medium: 4500,
  long: 8000,
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => string
  dismissToast: (id: string) => void
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => '',
  dismissToast: () => {},
})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const dismissToast = useCallback((id: string) => {
    const timer = timers.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timers.current.delete(id)
    }
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  const showToast = useCallback((options: ToastOptions) => {
    const id = crypto.randomUUID()
    const toast: ToastItem = {
      id,
      message: options.message,
      title: options.title,
      variant: options.variant ?? 'info',
      position: options.position ?? 'bottom-right',
      duration: options.duration ?? 'medium',
    }
    setToasts(prev => [...prev, toast])

    if (toast.duration !== 'persistent') {
      const timer = setTimeout(() => dismissToast(id), TOAST_DURATIONS_MS[toast.duration])
      timers.current.set(id, timer)
    }

    return id
  }, [dismissToast])

  // Clear any pending timers on unmount so they don't fire against a stale setter.
  useEffect(() => {
    const timerMap = timers.current
    return () => timerMap.forEach(timer => clearTimeout(timer))
  }, [])

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
