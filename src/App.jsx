import { useEffect, useMemo, useRef, useState } from 'react'
import FieldPicker from './components/FieldPicker.jsx'
import Detail, { CONF, show } from './components/Detail.jsx'
import { FIELDS, customField } from './lib/fields.js'
import { extractAll, extractField } from './lib/extract.js'
import { readFile } from './lib/readFile.js'
import { exportCSV, exportJSON } from './lib/export.js'
import { parseMoney, formatMoney } from './lib/normalize.js'
import { cn } from '@/lib/utils'
import { Toasts, useToasts } from './components/Toasts.jsx'

const saved = (k, def) => JSON.parse(localStorage.getItem(k) ?? 'null') ?? def
const DEFAULT = ['total', 'vencimiento', 'periodo', 'consumo', 'descuentos', 'empresa', 'referencia']
const byId = Object.fromEntries(FIELDS.map((f) => [f.id, f]))

// Recibos reales escaneados (en public/examples, fuera de git).
const EXAMPLES = [
  { src: '/examples/agua.jpg', label: 'Agua' },
  { src: '/examples/luz.jpg', label: 'Energía' },
  { src: '/examples/gas.jpg', label: 'Gas' },
]

const doubtful = (r, fields) => !r.loading && !r.queued && (r.error || r.results.total?.value == null || fields.some((f) => r.results[f.id]?.confidence === 'baja'))

export default function App() {
  const [customs, setCustoms] = useState(() => saved('extractor.customs', []))
  const [selected, setSelected] = useState(() => saved('extractor.selected', DEFAULT))
  const [receipts, setReceipts] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [examples, setExamples] = useState(EXAMPLES)
  const [showFields, setShowFields] = useState(false)
  const [query, setQuery] = useState('')
  const [onlyDoubts, setOnlyDoubts] = useState(false)
  const [over, setOver] = useState(false)
  const queue = useRef([])
  const running = useRef(false)
  const fileInput = useRef(null)
  const batch = useRef({ total: 0, done: 0, doubts: 0, failed: 0 })
  const [progress, setProgress] = useState(null) // { done, total } mientras lee
  const { toasts, toast, dismiss } = useToasts()

  const allFields = [...FIELDS, ...customs.map(customField)]
  const fields = allFields.filter((f) => selected.includes(f.id))

  useEffect(() => localStorage.setItem('extractor.customs', JSON.stringify(customs)), [customs])
  useEffect(() => localStorage.setItem('extractor.selected', JSON.stringify(selected)), [selected])
  useEffect(() => localStorage.removeItem('extractor.key'), [])

  const update = (id, patch) => setReceipts((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch(r) } : r)))

  // Lee los archivos de uno en uno para no congelar el navegador con cientos de recibos.
  async function runQueue() {
    if (running.current) return
    running.current = true
    while (queue.current.length) {
      const { id, file } = queue.current.shift()
      update(id, () => ({ queued: false, loading: true, status: 'Leyendo…' }))
      try {
        const res = await readFile(file, (s) => update(id, () => ({ status: s })))
        const results = extractAll(allFields, res.text)
        if (doubtful({ results }, fields)) batch.current.doubts++
        update(id, (r) => ({ text: res.text, method: res.method, thumb: res.thumb ?? r.thumb, results, loading: false }))
      } catch (e) {
        batch.current.failed++
        update(id, () => ({ loading: false, error: true, method: 'No se pudo leer: ' + e.message }))
        toast({ tone: 'error', title: `No se pudo leer "${file.name}"`, text: 'Prueba con un PDF o una foto más clara.' })
      }
      batch.current.done++
      setProgress({ done: batch.current.done, total: batch.current.total })
    }
    running.current = false
    const { done, doubts, failed } = batch.current
    batch.current = { total: 0, done: 0, doubts: 0, failed: 0 }
    setProgress(null)
    const ok = done - failed
    toast({
      tone: doubts || failed ? 'warn' : 'ok',
      title: `Listo: ${ok} ${ok === 1 ? 'recibo leído' : 'recibos leídos'}`,
      text: doubts ? `${doubts} para revisar.` : failed ? `${failed} no se pudieron leer.` : 'Todo se ve bien.',
      action: doubts ? { label: 'Revisar', onClick: () => setOnlyDoubts(true) } : undefined,
    })
  }

  function addFiles(files, example = false) {
    const items = files.map((file) => ({
      id: crypto.randomUUID(),
      file,
      name: file.name.replace(/\.[^.]+$/, ''),
      thumb: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
    }))
    setReceipts((rs) => [...items.map(({ id, name, thumb }) => ({ id, name, thumb, example, queued: true, results: {}, text: '' })), ...rs])
    setActiveId((a) => a ?? items[0]?.id)
    queue.current.push(...items)
    batch.current.total += items.length
    setProgress({ done: batch.current.done, total: batch.current.total })
    runQueue()
  }

  async function tryExample(ex) {
    const blob = await (await fetch(ex.src)).blob()
    const file = new File([blob], `Ejemplo ${ex.label.toLowerCase()}.jpg`, { type: blob.type })
    addFiles([file], true)
  }

  const toggle = (fid) => setSelected((s) => (s.includes(fid) ? s.filter((x) => x !== fid) : [...s, fid]))

  function addCustom(label) {
    const f = customField(label)
    if (!customs.includes(label)) setCustoms((c) => [...c, label])
    setSelected((s) => (s.includes(f.id) ? s : [...s, f.id]))
    setReceipts((rs) => rs.map((r) => ({ ...r, results: { ...r.results, [f.id]: r.text ? extractField(f, r.text) : null } })))
  }

  function edit(rid, fid, value) {
    const f = allFields.find((x) => x.id === fid)
    const money = f.type === 'money' || f.type === 'moneyList'
    const v = value === '' ? null : money ? parseMoney(value) : value
    update(rid, (r) => ({ results: { ...r.results, [fid]: v == null ? null : { value: v, confidence: 'alta' } } }))
  }

  // Quita recibos y ofrece deshacer (solo los que ya estaban leídos vuelven completos).
  function removeWhere(test, title) {
    const gone = receipts.filter(test)
    if (!gone.length) return
    const ids = new Set(gone.map((r) => r.id))
    queue.current = queue.current.filter((q) => !ids.has(q.id))
    const rest = receipts.filter((r) => !ids.has(r.id))
    setReceipts(rest)
    if (ids.has(activeId)) setActiveId(rest[0]?.id ?? null)
    const restorable = gone.filter((r) => !r.queued && !r.loading)
    toast({
      title,
      action: restorable.length ? { label: 'Deshacer', onClick: () => setReceipts((rs) => [...restorable, ...rs]) } : undefined,
    })
  }

  const remove = (id) => removeWhere((r) => r.id === id, 'Recibo quitado')
  const removeExamples = () => removeWhere((r) => r.example, 'Ejemplos quitados')
  const clearAll = () => removeWhere(() => true, `Se quitaron ${receipts.length} recibos`)

  function download(kind) {
    const name = (kind === 'csv' ? exportCSV : exportJSON)(ready, fields)
    toast({ title: `Descargado: ${ready.length} ${ready.length === 1 ? 'recibo' : 'recibos'}`, text: `Archivo ${name} en tu carpeta de descargas.` })
  }

  const ready = receipts.filter((r) => r.text && !r.loading && !r.example)
  const exampleCount = receipts.filter((r) => r.example).length
  const doubts = receipts.filter((r) => doubtful(r, fields)).length
  const sum = ready.reduce((a, r) => a + (r.results.total?.value ?? 0), 0)

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return receipts.filter((r) => {
      if (onlyDoubts && !doubtful(r, fields)) return false
      if (!q) return true
      return [r.name, r.results.empresa?.value, r.results.referencia?.value, r.results.titular?.value].some((v) => v && String(v).toLowerCase().includes(q))
    })
  }, [receipts, query, onlyDoubts, fields])

  const active = receipts.find((r) => r.id === activeId)

  // Flechas ↑ ↓ para moverse por la lista.
  useEffect(() => {
    const onKey = (e) => {
      if (!['ArrowDown', 'ArrowUp'].includes(e.key) || e.target.closest('input, textarea')) return
      const i = visible.findIndex((r) => r.id === activeId)
      const next = visible[Math.min(visible.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))]
      if (!next) return
      e.preventDefault()
      setActiveId(next.id)
      document.getElementById('row-' + next.id)?.scrollIntoView({ block: 'nearest' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visible, activeId])

  // El título de la pestaña muestra el avance, útil si estás en otra pestaña.
  useEffect(() => {
    document.title = progress ? `(${progress.done}/${progress.total}) Extractor` : 'Extractor'
  }, [progress])

  return (
    <div
      className="min-h-screen bg-background text-foreground"
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={(e) => e.relatedTarget === null && setOver(false)}
      onDrop={(e) => (e.preventDefault(), setOver(false), e.dataTransfer.files.length && addFiles([...e.dataTransfer.files]))}
    >
      {over && (
        <div className="pointer-events-none fixed inset-3 z-50 flex items-center justify-center border-2 border-dashed border-primary bg-background/90 text-xl font-medium">
          Suelta los recibos para leerlos
        </div>
      )}

      <header className="sticky top-0 z-10 border-b border-input bg-background">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-3">
          <span className="flex items-center gap-2 font-semibold">
            <span className="size-3 bg-primary" /> Extractor
          </span>
          <span className="hidden text-xs text-muted-foreground md:inline">· Todo pasa en tu navegador. Tus recibos no se suben a ningún lado.</span>
          <div className="ml-auto flex gap-2">
            <button disabled={!ready.length} onClick={() => download('csv')} className="border border-foreground px-3 py-1.5 text-sm disabled:opacity-30">
              Excel{ready.length ? ` (${ready.length})` : ''}
            </button>
            <button disabled={!ready.length} onClick={() => download('json')} className="hidden border border-input px-3 py-1.5 text-sm disabled:opacity-30 sm:block">JSON</button>
            <button onClick={() => fileInput.current.click()} className="bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:opacity-90">Subir recibos</button>
            <input ref={fileInput} type="file" multiple accept=".pdf,image/*,.txt" className="hidden" onChange={(e) => (addFiles([...e.target.files]), (e.target.value = ''))} />
          </div>
        </div>
        {progress && (
          <div className="flex items-center gap-3 border-t border-input bg-muted px-5 py-1.5 text-xs">
            <span className="shrink-0 tabular-nums">Leyendo {Math.min(progress.done + 1, progress.total)} de {progress.total}</span>
            <div className="h-1 flex-1 bg-input">
              <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            </div>
            <span className="shrink-0 text-muted-foreground">Puedes seguir trabajando mientras tanto</span>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-5 py-6">
        {/* Qué datos sacar: siempre a la vista, en una línea */}
        <section className="border border-input">
          <button onClick={() => setShowFields((s) => !s)} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm">
            <span className="font-medium">Datos a sacar</span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{fields.map((f) => f.label).join(' · ') || 'Ninguno'}</span>
            <span className="shrink-0 text-primary">{showFields ? 'Listo' : 'Cambiar'}</span>
          </button>
          {showFields && (
            <div className="border-t border-input p-4">
              <FieldPicker fields={allFields} selected={selected} onToggle={toggle} onAddCustom={addCustom} />
            </div>
          )}
        </section>

        {receipts.length === 0 ? (
          <section className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
            <button onClick={() => fileInput.current.click()} className="flex min-h-72 flex-col items-center justify-center gap-2 border border-dashed border-foreground p-8 text-center hover:bg-muted">
              <span className="text-2xl font-semibold tracking-tight">Arrastra tus recibos aquí</span>
              <span className="text-sm text-muted-foreground">o haz clic para elegirlos. PDF o foto. Puedes soltar cientos a la vez.</span>
            </button>
            {examples.length > 0 && (
              <div className="border border-input p-4">
                <div className="mb-3 text-sm font-medium">O prueba con un recibo real</div>
                <div className="grid grid-cols-3 gap-3">
                  {examples.map((ex) => (
                    <button key={ex.src} onClick={() => tryExample(ex)} className="group text-left">
                      <div className="aspect-[3/4] overflow-hidden border border-input bg-muted group-hover:border-foreground">
                        <img src={ex.src} alt={`Recibo de ${ex.label.toLowerCase()}`} onError={() => setExamples((xs) => xs.filter((x) => x !== ex))} className="h-full w-full object-cover object-top" />
                      </div>
                      <div className="mt-1.5 flex justify-between text-sm">
                        <span>{ex.label}</span>
                        <span className="text-primary opacity-0 group-hover:opacity-100">Extraer →</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : (
          <>
            {/* Resumen */}
            <section className="grid grid-cols-2 border border-input sm:grid-cols-4">
              {[
                ['Recibos', receipts.length],
                ['Suma de totales', formatMoney(sum)],
                ['Leyendo', progress ? `${Math.min(progress.done + 1, progress.total)} de ${progress.total}` : 'Nada'],
                ['Con dudas', doubts],
              ].map(([k, v], i) => (
                <div key={k} className={cn('p-4', i > 0 && 'border-l border-input', i === 2 && 'max-sm:border-l-0 max-sm:border-t', i === 3 && 'max-sm:border-t')}>
                  <div className="text-xs text-muted-foreground">{k}</div>
                  <div className={cn('mt-1 text-xl font-semibold tabular-nums', k === 'Con dudas' && doubts > 0 && 'text-primary')}>{v}</div>
                </div>
              ))}
            </section>

            <section className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
              {/* Lista */}
              <div className="border border-foreground">
                <div className="flex items-center gap-2 border-b border-input bg-muted p-2">
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por empresa, referencia o nombre" className="min-w-0 flex-1 border border-input bg-background px-3 py-1.5 text-sm outline-none focus:border-foreground" />
                  <button onClick={() => setOnlyDoubts((s) => !s)} className={cn('shrink-0 border px-3 py-1.5 text-sm', onlyDoubts ? 'border-foreground bg-foreground text-background' : 'border-input bg-background')}>
                    Con dudas
                  </button>
                </div>
                <button
                  onClick={() => fileInput.current.click()}
                  className="flex w-full items-center justify-center gap-2 border-b border-dashed border-input px-3 py-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <span className="text-primary">+</span> Agregar recibos <span className="hidden text-xs sm:inline">(o suéltalos en cualquier parte)</span>
                </button>
                {exampleCount > 0 && (
                  <div className="flex items-center justify-between gap-2 border-b border-input bg-amber-50 px-3 py-2 text-sm">
                    <span>{exampleCount === 1 ? 'Hay 1 recibo de ejemplo' : `Hay ${exampleCount} recibos de ejemplo`}. No cuentan en la suma ni en el Excel.</span>
                    <button onClick={removeExamples} className="shrink-0 border border-foreground bg-background px-2.5 py-1 text-xs hover:bg-foreground hover:text-background">
                      Quitar ejemplos
                    </button>
                  </div>
                )}
                <ul className="max-h-[70vh] overflow-y-auto">
                  {visible.map((r) => {
                    const total = r.results.total?.value
                    const due = r.results.vencimiento
                    const doubt = doubtful(r, fields)
                    return (
                      <li key={r.id} id={'row-' + r.id} style={{ contentVisibility: 'auto', containIntrinsicSize: '56px' }}>
                        <button
                          onClick={() => setActiveId(r.id)}
                          className={cn('flex w-full items-center gap-3 border-b border-input px-3 py-2 text-left text-sm', r.id === activeId ? 'bg-muted shadow-[inset_3px_0_0_var(--primary)]' : 'hover:bg-muted/60')}
                        >
                          <div className="h-10 w-8 shrink-0 overflow-hidden border border-input bg-muted">
                            {r.thumb && <img src={r.thumb} alt="" loading="lazy" className="h-full w-full object-cover object-top" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-medium">{r.results.empresa?.value ?? r.name}</span>
                              {r.example && <span className="shrink-0 border border-amber-500 px-1 text-[10px] text-amber-700 uppercase">Ejemplo</span>}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">
                              {r.queued ? 'En cola' : r.loading ? r.status : r.error ? r.method : due ? `Vence ${show(byId.vencimiento, due)}` : r.name}
                            </div>
                          </div>
                          <div className="shrink-0 text-right tabular-nums">{total != null ? formatMoney(total) : r.loading || r.queued ? '…' : '—'}</div>
                          <span className={cn('size-1.5 shrink-0', r.loading || r.queued ? 'animate-pulse bg-input' : doubt ? CONF.baja.color : CONF.alta.color)} title={doubt ? 'Tiene datos dudosos o vacíos' : ''} />
                        </button>
                      </li>
                    )
                  })}
                  {!visible.length && <li className="p-6 text-center text-sm text-muted-foreground">Nada coincide con la búsqueda.</li>}
                </ul>
                <div className="flex justify-between p-2 text-xs text-muted-foreground">
                  <span>{visible.length} de {receipts.length}</span>
                  <button onClick={clearAll} className="hover:text-primary">Quitar todos</button>
                </div>
              </div>

              {/* Detalle */}
              <div className="lg:sticky lg:top-16">
                {active ? (
                  <Detail receipt={active} fields={fields} onEdit={(fid, v) => edit(active.id, fid, v)} onRemove={() => remove(active.id)} />
                ) : (
                  <div className="border border-input p-10 text-center text-sm text-muted-foreground">Elige un recibo de la lista.</div>
                )}
              </div>
            </section>
          </>
        )}
      </main>
      <Toasts toasts={toasts} dismiss={dismiss} />
    </div>
  )
}
