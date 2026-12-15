function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  URL.revokeObjectURL(url)
}

const cell = (r) => (r == null ? '' : r.value ?? '')
const stamp = () => new Date().toISOString().slice(0, 10)

export function exportCSV(receipts, fields) {
  const head = ['archivo', ...fields.map((f) => f.label)]
  const rows = receipts.map((r) => [r.name, ...fields.map((f) => cell(r.results[f.id]))])
  const csv = [head, ...rows].map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n')
  const name = `recibos-${stamp()}.csv`
  // Excel en español usa ";" como separador. El BOM hace que lea bien las tildes.
  download(name, '\uFEFF' + csv, 'text/csv')
  return name
}

export function exportJSON(receipts, fields) {
  const data = receipts.map((r) => ({
    archivo: r.name,
    ...Object.fromEntries(fields.map((f) => [f.label, r.results[f.id] ?? null])),
  }))
  const name = `recibos-${stamp()}.json`
  download(name, JSON.stringify(data, null, 2), 'application/json')
  return name
}
