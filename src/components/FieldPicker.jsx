import { useState } from 'react'
import { cn } from '@/lib/utils'

export default function FieldPicker({ fields, selected, onToggle, onAddCustom }) {
  const [custom, setCustom] = useState('')
  const add = (e) => {
    e.preventDefault()
    if (custom.trim()) onAddCustom(custom.trim())
    setCustom('')
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {fields.map((f) => {
          const on = selected.includes(f.id)
          return (
            <button
              key={f.id}
              onClick={() => onToggle(f.id)}
              aria-pressed={on}
              className={cn(
                'border px-3 py-1.5 text-sm transition-colors',
                on ? 'border-foreground bg-foreground text-background' : 'border-input bg-background hover:border-foreground',
              )}
            >
              {f.label}
            </button>
          )
        })}
      </div>
      <form onSubmit={add} className="border border-input bg-muted p-4">
        <div className="mb-2 text-xs text-muted-foreground">Otro dato</div>
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder='Escríbelo como sale en el recibo, ej. "alumbrado público"'
          className="w-full border border-foreground bg-background px-3 py-2.5 text-sm outline-none"
        />
        <div className="mt-2 text-xs text-muted-foreground">Presiona Enter para agregarlo.</div>
      </form>
    </div>
  )
}
