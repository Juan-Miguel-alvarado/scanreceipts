// Convierte textos de montos y fechas en valores limpios.

// Montos: "$ 45.300,00", "45,300.00", "45300", "-$1.200", "$ 1.200-"
export const MONEY_RE = /-?\$?\s?-?\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{1,2})?-?|-?\$\s?-?\d+(?:[.,]\d{1,2})?-?|-?\d+[.,]\d{2}\b-?/g

export function parseMoney(raw) {
  if (raw == null) return null
  let s = String(raw).trim()
  const negative = /^-|-$|^\(.*\)$/.test(s) || /^\$\s?-/.test(s)
  s = s.replace(/[^\d.,]/g, '')
  if (!s) return null
  const lastSep = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','))
  // Si después del último separador hay 1 o 2 dígitos, es decimal.
  if (lastSep !== -1 && s.length - lastSep - 1 <= 2) {
    s = s.slice(0, lastSep).replace(/[.,]/g, '') + '.' + s.slice(lastSep + 1)
  } else {
    s = s.replace(/[.,]/g, '')
  }
  const n = Number(s)
  if (Number.isNaN(n)) return null
  return negative ? -n : n
}

export function formatMoney(n) {
  if (n == null) return ''
  return n.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 2 })
}

const MONTHS = {
  ene: 1, enero: 1, feb: 2, febrero: 2, mar: 3, marzo: 3, abr: 4, abril: 4,
  may: 5, mayo: 5, jun: 6, junio: 6, jul: 7, julio: 7, ago: 8, agosto: 8,
  sep: 9, sept: 9, set: 9, septiembre: 9, oct: 10, octubre: 10,
  nov: 11, noviembre: 11, dic: 12, diciembre: 12,
}

export const DATE_RE = new RegExp(
  String.raw`\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b` +
    String.raw`|\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b` +
    String.raw`|\b\d{1,2}(?:\s+de)?[\s\-/]+(?:${Object.keys(MONTHS).join('|')})\.?(?:\s+de)?[\s\-/]+\d{2,4}\b`,
  'gi',
)

const pad = (n) => String(n).padStart(2, '0')
const fullYear = (y) => (y < 100 ? 2000 + y : y)

// Devuelve "AAAA-MM-DD" o null.
export function parseDate(raw) {
  if (!raw) return null
  const s = raw.toLowerCase().trim()
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/)
  if (m) return valid(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/)
  if (m) return valid(fullYear(+m[3]), +m[2], +m[1]) // día/mes/año (formato latino)
  m = s.match(/^(\d{1,2})(?:\s+de)?[\s\-/]+([a-z]+)\.?(?:\s+de)?[\s\-/]+(\d{2,4})$/)
  if (m && MONTHS[m[2]]) return valid(fullYear(+m[3]), MONTHS[m[2]], +m[1])
  return null
}

function valid(y, mo, d) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null
  return `${y}-${pad(mo)}-${pad(d)}`
}

// Quita tildes y pasa a minúsculas, para buscar palabras clave.
export function plain(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}
