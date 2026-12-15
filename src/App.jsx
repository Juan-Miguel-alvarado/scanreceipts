import { useEffect, useState } from 'react'
import Dropzone from './components/Dropzone.jsx'
import FieldPicker from './components/FieldPicker.jsx'
import ResultsTable from './components/ResultsTable.jsx'
import { FIELDS, customField } from './lib/fields.js'
import { extractAll, extractField } from './lib/extract.js'
import { readFile } from './lib/readFile.js'
import { aiExtract } from './lib/aiFallback.js'
import { exportCSV, exportJSON } from './lib/export.js'
import { parseMoney } from './lib/normalize.js'

const saved = (k, def) => JSON.parse(localStorage.getItem(k) ?? 'null') ?? def
const DEFAULT = ['total', 'fecha', 'vencimiento', 'consumo', 'descuentos']

export default function App() {
  const [customs, setCustoms] = useState(() => saved('extractor.customs', []))
  const [selected, setSelected] = useState(() => saved('extractor.selected', DEFAULT))
  const [receipts, setReceipts] = useState([])
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('extractor.key') || '')
  const [showKey, setShowKey] = useState(false)
  const [viewText, setViewText] = useState(null)
  const [aiBusy, setAiBusy] = useState(false)

  const allFields = [...FIELDS, ...customs.map(customField)]
  const fields = allFields.filter((f) => selected.includes(f.id))

  useEffect(() => localStorage.setItem('extractor.customs', JSON.stringify(customs)), [customs])
  useEffect(() => localStorage.setItem('extractor.selected', JSON.stringify(selected)), [selected])
  useEffect(() => localStorage.setItem('extractor.key', apiKey), [apiKey])

  const update = (id, patch) => setReceipts((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch(r) } : r)))

  async function handleFiles(files) {
    for (const file of files) {
      const id = crypto.randomUUID()
      setReceipts((rs) => [...rs, { id, name: file.name, status: 'Leyendo…', results: {}, text: '' }])
      try {
        const { text, method } = await readFile(file, (s) => update(id, () => ({ status: s })))
        const results = extractAll(allFields, text)
        update(id, () => ({ text, results, status: `Listo (${method})` }))
      } catch (e) {
        update(id, () => ({ status: 'Error: ' + e.message }))
      }
    }
  }

  function toggle(fid) {
    setSelected((s) => (s.includes(fid) ? s.filter((x) => x !== fid) : [...s, fid]))
  }

  function addCustom(label) {
    const f = customField(label)
    if (!customs.includes(label)) setCustoms((c) => [...c, label])
    setSelected((s) => (s.includes(f.id) ? s : [...s, f.id]))
    setReceipts((rs) => rs.map((r) => ({ ...r, results: { ...r.results, [f.id]: r.text ? extractField(f, r.text) : null } })))
  }

  function edit(rid, fid, value) {
    const f = allFields.find((x) => x.id === fid)
    const isMoney = f.type === 'money' || f.type === 'moneyList'
    const v = value === '' ? null : isMoney ? parseMoney(value) : value
    update(rid, (r) => ({ results: { ...r.results, [fid]: v == null ? null : { value: v, confidence: 'alta' } } }))
  }

  // Campos vacíos o con confianza baja, por recibo.
  const weak = (r) => fields.filter((f) => !r.results[f.id] || r.results[f.id].confidence === 'baja')
  const pending = receipts.filter((r) => r.text && weak(r).length)

  async function improveWithAI() {
    if (!apiKey) return setShowKey(true)
    setAiBusy(true)
    for (const r of pending) {
      try {
        const missing = weak(r)
        const ai = await aiExtract({ apiKey, text: r.text, fields: missing })
        update(r.id, (cur) => {
          const results = { ...cur.results }
          for (const f of missing) if (ai[f.id] != null) results[f.id] = { value: ai[f.id], confidence: 'ia' }
          return { results }
        })
      } catch (e) {
        update(r.id, () => ({ status: e.message }))
      }
    }
    setAiBusy(false)
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Extractor</h1>
            <p className="text-sm text-slate-500">Saca los datos de tus recibos de agua, luz, gas y más. Todo pasa en tu navegador.</p>
          </div>
          <button onClick={() => setShowKey((s) => !s)} className="text-sm text-slate-500 underline">Ajustes</button>
        </header>

        {showKey && (
          <div className="rounded-xl bg-white p-4 text-sm shadow-sm">
            <p className="mb-2 text-slate-600">
              Opcional: API key de Anthropic para el botón "Mejorar con IA" (usa Claude Haiku, el modelo más barato).
              Solo se envía el texto de los campos que faltan. La key se guarda en este navegador.
            </p>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value.trim())}
              placeholder="sk-ant-…"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </div>
        )}

        <FieldPicker fields={allFields} selected={selected} onToggle={toggle} onAddCustom={addCustom} />
        <Dropzone onFiles={handleFiles} />

        {receipts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button onClick={() => exportCSV(receipts, fields)} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-white">Descargar CSV</button>
            <button onClick={() => exportJSON(receipts, fields)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5">Descargar JSON</button>
            {pending.length > 0 && (
              <button onClick={improveWithAI} disabled={aiBusy} className="rounded-lg bg-violet-600 px-3 py-1.5 text-white disabled:opacity-50">
                {aiBusy ? 'Preguntando…' : `Mejorar con IA (${pending.length})`}
              </button>
            )}
            <button onClick={() => setReceipts([])} className="ml-auto text-slate-500 underline">Limpiar</button>
          </div>
        )}

        <ResultsTable
          receipts={receipts}
          fields={fields}
          onEdit={edit}
          onRemove={(id) => setReceipts((rs) => rs.filter((r) => r.id !== id))}
          onShowText={setViewText}
        />

        {receipts.length > 0 && (
          <p className="text-xs text-slate-500">
            Punto verde: seguro · amarillo: revisar · rojo: adivinado · morado: lo sacó la IA. Puedes corregir cualquier valor haciendo clic.
          </p>
        )}
      </div>

      {viewText && (
        <div onClick={() => setViewText(null)} className="fixed inset-0 flex items-center justify-center bg-black/40 p-4">
          <pre onClick={(e) => e.stopPropagation()} className="max-h-[80vh] max-w-3xl overflow-auto rounded-xl bg-white p-4 text-xs whitespace-pre-wrap">
            {viewText.text}
          </pre>
        </div>
      )}
    </div>
  )
}
