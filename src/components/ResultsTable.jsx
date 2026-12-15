import { formatMoney } from '../lib/normalize.js'

const DOT = { alta: 'bg-emerald-500', media: 'bg-amber-400', baja: 'bg-red-400', ia: 'bg-violet-500' }

function show(field, r) {
  if (!r || r.value == null) return ''
  if (field.type === 'money' || field.type === 'moneyList' || typeof r.value === 'number') return formatMoney(r.value)
  return String(r.value)
}

export default function ResultsTable({ receipts, fields, onEdit, onRemove, onShowText }) {
  if (!receipts.length) return null
  return (
    <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-slate-100 text-left text-slate-600">
          <tr>
            <th className="p-2">Archivo</th>
            {fields.map((f) => (
              <th key={f.id} className="p-2 whitespace-nowrap">{f.label}</th>
            ))}
            <th />
          </tr>
        </thead>
        <tbody>
          {receipts.map((rec) => (
            <tr key={rec.id} className="border-t border-slate-100 align-top">
              <td className="p-2">
                <div className="font-medium text-slate-800">{rec.name}</div>
                <div className="text-xs text-slate-500">
                  {rec.status}
                  {rec.text && (
                    <button onClick={() => onShowText(rec)} className="ml-2 underline">ver texto</button>
                  )}
                </div>
              </td>
              {fields.map((f) => {
                const r = rec.results[f.id]
                return (
                  <td key={f.id} className="p-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        title={r ? `confianza ${r.confidence}` : 'no encontrado'}
                        className={`h-2 w-2 shrink-0 rounded-full ${r ? DOT[r.confidence] : 'bg-slate-200'}`}
                      />
                      <input
                        defaultValue={show(f, r)}
                        key={show(f, r)}
                        onBlur={(e) => e.target.value !== show(f, r) && onEdit(rec.id, f.id, e.target.value)}
                        placeholder="—"
                        className="w-full min-w-24 rounded border border-transparent px-1 hover:border-slate-200 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    {r?.items?.map((it, i) => (
                      <div key={i} className="pl-3.5 text-xs text-slate-500">
                        {it.label}: {formatMoney(it.amount)}
                      </div>
                    ))}
                  </td>
                )
              })}
              <td className="p-2">
                <button onClick={() => onRemove(rec.id)} className="text-slate-400 hover:text-red-500" title="Quitar">✕</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
