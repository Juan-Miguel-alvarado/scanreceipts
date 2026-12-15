import { useState } from 'react'

export default function Dropzone({ onFiles }) {
  const [over, setOver] = useState(false)
  const take = (list) => list?.length && onFiles([...list])

  return (
    <label
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => (e.preventDefault(), setOver(false), take(e.dataTransfer.files))}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition ${
        over ? 'border-emerald-500 bg-emerald-50' : 'border-slate-300 bg-white hover:border-slate-400'
      }`}
    >
      <span className="text-lg font-medium text-slate-700">Arrastra tus recibos aquí</span>
      <span className="text-sm text-slate-500">o haz clic para elegirlos · PDF, JPG, PNG</span>
      <input
        type="file"
        multiple
        accept=".pdf,image/*,.txt"
        className="hidden"
        onChange={(e) => (take(e.target.files), (e.target.value = ''))}
      />
    </label>
  )
}
