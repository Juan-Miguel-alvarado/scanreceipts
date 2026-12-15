// Detalle de un recibo: todos los datos elegidos + la imagen original.
import { useState } from 'react'
import { formatMoney } from '@/lib/normalize.js'
import { cn } from '@/lib/utils'

export const CONF = {
  alta: { color: 'bg-foreground', text: 'Seguro' },
  media: { color: 'bg-amber-500', text: 'Revisar' },
  baja: { color: 'bg-primary', text: 'Dudoso' },
}

export function show(f, r) {
  if (!r || r.value == null) return ''
  if (f.type === 'money' || f.type === 'moneyList' || typeof r.value === 'number') return formatMoney(r.value)
  if (f.type === 'date') return new Date(r.value + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
  return String(r.value)
}

export default function Detail({ receipt: r, fields, onEdit, onRemove }) {
  const [showText, setShowText] = useState(false)
  const rest = fields.filter((f) => f.id !== 'total')

  return (
    <div className="grid border border-foreground bg-background lg:grid-cols-[1fr_260px]">
      <div className="min-w-0 p-6">
        <div className="flex items-start justify-between gap-4 border-b border-input pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="truncate">{r.name}</span>
              {r.example && <span className="shrink-0 border border-amber-500 px-1 text-[10px] text-amber-700 uppercase">Ejemplo</span>}
            </div>
            <div className="text-3xl font-semibold tracking-tight tabular-nums">
              {r.loading ? 'Leyendo…' : r.results.total?.value != null ? formatMoney(r.results.total.value) : 'Sin total'}
            </div>
          </div>
          <button onClick={onRemove} className="shrink-0 text-sm text-muted-foreground hover:text-primary">{r.example ? 'Quitar ejemplo' : 'Quitar'}</button>
        </div>

        {r.loading || r.queued ? (
          <p className="mt-4 text-sm text-muted-foreground">{r.queued ? 'En cola…' : r.status}</p>
        ) : (
          <>
            <dl>
              {rest.map((f) => {
                const v = r.results[f.id]
                const c = v && CONF[v.confidence]
                const text = show(f, v)
                return (
                  <div key={f.id} className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-baseline gap-4 border-b border-input py-2.5">
                    <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className={cn('size-1.5 shrink-0', c ? c.color : 'bg-input')} title={c?.text ?? 'No encontrado'} />
                      {f.label}
                    </dt>
                    <dd className="min-w-0">
                      <input
                        key={r.id + text}
                        defaultValue={text}
                        placeholder="—"
                        onBlur={(e) => e.target.value !== text && onEdit(f.id, e.target.value)}
                        className="w-full truncate bg-transparent text-right text-sm tabular-nums outline-none placeholder:text-input focus:underline focus:decoration-primary focus:underline-offset-4"
                      />
                      {v?.items?.map((it, i) => (
                        <div key={i} className="flex justify-end gap-3 text-xs text-muted-foreground">
                          <span className="truncate">{it.label}</span>
                          <span className="tabular-nums">{formatMoney(Math.abs(it.amount))}</span>
                        </div>
                      ))}
                    </dd>
                  </div>
                )
              })}
            </dl>
            <button onClick={() => setShowText((s) => !s)} className="mt-4 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
              {showText ? 'Ocultar texto leído' : 'Ver texto leído'}
            </button>
            {showText && <pre className="mt-2 max-h-60 overflow-auto border border-input bg-muted p-3 text-xs whitespace-pre-wrap">{r.text}</pre>}
          </>
        )}
      </div>

      <div className="border-t border-input bg-muted p-4 lg:border-t-0 lg:border-l">
        {r.thumb ? (
          <a href={r.thumb} target="_blank" rel="noreferrer" title="Ver en grande">
            <img src={r.thumb} alt={r.name} className={cn('w-full border border-input bg-background', r.loading && 'opacity-40')} />
          </a>
        ) : (
          <div className="aspect-[3/4] border border-input bg-background" />
        )}
      </div>
    </div>
  )
}
