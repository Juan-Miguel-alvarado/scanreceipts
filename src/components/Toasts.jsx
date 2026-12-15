// Avisos pequeños abajo a la derecha. Se van solos después de unos segundos.
import { useCallback, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export function useToasts() {
  const [toasts, setToasts] = useState([])
  const timers = useRef({})

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current[id])
    setToasts((ts) => ts.filter((t) => t.id !== id))
  }, [])

  // toast({ title, text?, tone?: 'ok' | 'warn' | 'error', action?: { label, onClick } })
  const toast = useCallback(
    (t) => {
      const id = crypto.randomUUID()
      setToasts((ts) => [...ts.slice(-3), { ...t, id }])
      timers.current[id] = setTimeout(() => dismiss(id), t.action ? 7000 : 4500)
    },
    [dismiss],
  )

  return { toasts, toast, dismiss }
}

const BAR = { ok: 'bg-foreground', warn: 'bg-amber-500', error: 'bg-primary' }

export function Toasts({ toasts, dismiss }) {
  return (
    <div className="fixed right-4 bottom-4 z-50 flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="flex animate-in border border-foreground bg-background shadow-[4px_4px_0_0_var(--foreground)] fade-in slide-in-from-bottom-2">
          <span className={cn('w-1 shrink-0', BAR[t.tone ?? 'ok'])} />
          <div className="min-w-0 flex-1 px-4 py-3">
            <div className="text-sm font-medium">{t.title}</div>
            {t.text && <div className="mt-0.5 text-xs text-muted-foreground">{t.text}</div>}
          </div>
          {t.action && (
            <button
              onClick={() => (t.action.onClick(), dismiss(t.id))}
              className="shrink-0 border-l border-input px-4 text-sm font-medium text-primary hover:bg-muted"
            >
              {t.action.label}
            </button>
          )}
          <button onClick={() => dismiss(t.id)} className="shrink-0 border-l border-input px-3 text-muted-foreground hover:bg-muted" aria-label="Cerrar">
            ×
          </button>
        </div>
      ))}
    </div>
  )
}
