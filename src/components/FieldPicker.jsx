import { useState } from 'react'

export default function FieldPicker({ fields, selected, onToggle, onAddCustom }) {
  const [custom, setCustom] = useState('')
  const add = (e) => {
    e.preventDefault()
    if (custom.trim()) onAddCustom(custom.trim())
    setCustom('')
  }

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <h2 className="mb-3 font-semibold text-slate-800">¿Qué quieres sacar?</h2>
      <div className="flex flex-wrap gap-2">
        {fields.map((f) => {
          const on = selected.includes(f.id)
          return (
            <button
              key={f.id}
              onClick={() => onToggle(f.id)}
              className={`rounded-full border px-3 py-1 text-sm transition ${
                on ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          )
        })}
      </div>
      <form onSubmit={add} className="mt-3 flex gap-2">
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder='Otro campo, como está escrito en el recibo (ej. "alumbrado público")'
          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-emerald-500"
        />
        <button className="rounded-lg bg-slate-800 px-3 py-1.5 text-sm text-white">Agregar</button>
      </form>
    </div>
  )
}
