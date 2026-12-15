// Motor de reglas: busca cada campo en el texto del recibo, sin IA.
import { MONEY_RE, DATE_RE, parseMoney, parseDate, plain } from './normalize.js'

const UNIT_RE = /(\d+(?:[.,]\d+)?)\s*(m3|m³|mt3|metros cubicos|kwh|kw\/h|gal|galones|m 3)(?![a-z0-9])/i
// "Consumo (M3): 14" -> unidad entre paréntesis y número después (el OCR a veces daña la unidad)
const UNIT_BEFORE_RE = /^[^\w(]*\(\s*([mk][a-z³0-9/]{0,3})\s*\)\s*:?\s*(\d+(?:[.,]\d+)?)\b/i
const LOOKAHEAD = 2

// Empresas de servicios comunes en Colombia: si aparece la marca, ya sabemos quién es.
const COMPANIES = [
  ['veolia', 'Veolia'], ['afinia', 'Afinia'], ['surtigas', 'Surtigas'], ['air-e', 'Air-e'],
  ['vanti', 'Vanti'], ['gases del caribe', 'Gases del Caribe'], ['gases de occidente', 'Gases de Occidente'],
  ['efigas', 'Efigas'], ['enel', 'Enel'], ['codensa', 'Codensa'], ['celsia', 'Celsia'], ['essa', 'ESSA'],
  ['electrohuila', 'Electrohuila'], ['cens', 'CENS'], ['chec', 'CHEC'], ['edeq', 'EDEQ'], ['emcali', 'EMCALI'],
  ['triple a', 'Triple A'], ['acuavalle', 'Acuavalle'], ['aguas de cartagena', 'Aguas de Cartagena'],
  ['acueducto de bogota', 'Acueducto de Bogotá'], ['empresas publicas de medellin', 'EPM'], ['epm', 'EPM'],
  ['claro colombia', 'Claro'], ['comcel', 'Claro'], ['movistar', 'Movistar'], ['tigo', 'Tigo'], ['etb', 'ETB'],
]

// Palabras que indican que el nombre del titular ya terminó.
const NAME_STOP = new Set(['IDENTIFICACION', 'IDENTIFICACIÓN', 'NIT', 'CC', 'CEDULA', 'CÉDULA', 'BARRIO', 'CARRERA', 'CALLE', 'CR', 'KR', 'CL', 'DIRECCION', 'DIRECCIÓN', 'ESTRATO', 'FECHA', 'TOTAL', 'NIC', 'CONTRATO', 'USO'])

export function toLines(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

// Busca la palabra clave como palabra completa (para que "total" no coincida con "subtotal").
// Devuelve { start, end } o null.
function findKey(line, key) {
  const p = plain(line)
  const k = plain(key)
  let i = p.indexOf(k)
  while (i !== -1) {
    const before = p[i - 1]
    const after = p[i + k.length]
    if ((!before || !/[a-z]/.test(before)) && (!after || !/[a-z]/.test(after))) return { start: i, end: i + k.length }
    i = p.indexOf(k, i + 1)
  }
  return null
}

const hasAvoid = (line, field) => (field.avoid || []).some((w) => plain(line).includes(w))

function firstMoney(s) {
  for (const m of s.matchAll(MONEY_RE)) {
    const n = parseMoney(m[0])
    // ignora números sueltos pequeños sin "$" (probablemente no son plata)
    if (n != null && (Math.abs(n) >= 100 || m[0].includes('$'))) return { raw: m[0].trim(), value: n, at: m.index }
  }
  return null
}

function firstDate(s) {
  for (const m of s.matchAll(DATE_RE)) {
    const d = parseDate(m[0])
    if (d) return { raw: m[0], value: d, at: m.index }
  }
  return null
}

function cleanName(raw) {
  const words = raw.split(/\s+/).filter((w) => !/^SRA?\.?$/.test(w))
  const out = []
  for (const w of words) {
    if (NAME_STOP.has(w)) break
    out.push(w)
  }
  return out.length >= 2 ? out.slice(0, 5).join(' ') : null
}

function readValue(field, s) {
  switch (field.type) {
    case 'money':
      return firstMoney(s)
    case 'date':
      return firstDate(s)
    case 'consumption': {
      let m = s.match(UNIT_RE)
      if (m) return { raw: m[0], value: `${m[1].replace(',', '.')} ${unit(m[2])}`, at: m.index }
      m = s.match(UNIT_BEFORE_RE)
      if (m) return { raw: m[0], value: `${m[2].replace(',', '.')} ${unit(m[1])}`, at: m.index }
      return null
    }
    case 'name': {
      const m = s.match(/\b(?:SRA?\.?\s+)?[A-ZÁÉÍÓÚÑ]{2,}(?:\s+[A-ZÁÉÍÓÚÑ]{2,}){1,6}/)
      const v = m && cleanName(m[0])
      return v ? { raw: m[0], value: v, at: m.index } : null
    }
    case 'text': {
      const clean = s.replace(/^[\s:#.\-–=]+/, '')
      if (!clean.trim()) return null
      const offset = s.length - clean.length
      if (field.pattern) {
        const m = clean.match(field.pattern)
        return m ? { raw: m[1], value: m[1].trim(), at: offset + m.index } : null
      }
      return { raw: clean, value: clean.trim(), at: offset }
    }
    case 'auto':
      return firstMoney(s) || firstDate(s) || readValue({ type: 'text' }, s)
    default:
      return null
  }
}

function unit(u) {
  const p = plain(u)
  if (p.includes('k')) return 'kWh'
  if (p.startsWith('gal')) return 'gal'
  return 'm3'
}

// Todos los valores posibles de una línea, con su posición.
function readAll(field, s) {
  const out = []
  let from = 0
  while (from < s.length) {
    const r = readValue(field, s.slice(from))
    if (!r) break
    out.push({ ...r, at: from + r.at })
    from += r.at + Math.max(r.raw.length, 1)
  }
  return out
}

// Busca un valor: primero en la misma línea después de la clave. Si no está,
// mira las líneas de abajo y toma el valor que esté en la misma columna que la clave
// (muchos recibos ponen los títulos en una fila y los valores en la de abajo).
function searchField(field, lines) {
  const below = field.type === 'text' ? 1 : LOOKAHEAD
  for (let k = 0; k < field.keys.length; k++) {
    for (let i = 0; i < lines.length; i++) {
      if (hasAvoid(lines[i], field)) continue
      const key = findKey(lines[i], field.keys[k])
      if (!key) continue
      const same = readValue(field, lines[i].slice(key.end))
      if (same) return { value: same.value, confidence: k < 3 ? 'alta' : 'media' }

      const column = (key.start + key.end) / 2 / lines[i].length
      for (let j = 1; j <= below && i + j < lines.length; j++) {
        const next = lines[i + j]
        const options = readAll(field, next)
        if (!options.length) continue
        const best = options.reduce((a, b) =>
          Math.abs((b.at + b.raw.length / 2) / next.length - column) < Math.abs((a.at + a.raw.length / 2) / next.length - column) ? b : a,
        )
        return { value: best.value, confidence: options.length === 1 ? 'media' : 'baja' }
      }
    }
  }
  return null
}

function extractMoneyList(field, lines) {
  const items = []
  lines.forEach((line, i) => {
    if (!field.keys.some((k) => findKey(line, k))) return
    const money = firstMoney(line) || (lines[i + 1] && firstMoney(lines[i + 1]))
    if (!money || money.value === 0) return
    const label = line.replace(MONEY_RE, '').replace(/[:$]/g, '').trim()
    items.push({ label, amount: -Math.abs(money.value) })
  })
  if (!items.length) return null
  return { value: items.reduce((a, b) => a + b.amount, 0), items, confidence: 'alta' }
}

function extractCompany(lines) {
  const all = plain(lines.join(' '))
  for (const [k, name] of COMPANIES) {
    if (new RegExp(`(^|[^a-z])${k}([^a-z]|$)`).test(all)) return { value: name, confidence: 'alta' }
  }
  // Nombre legal: "ALGO S.A. E.S.P." o "ALGO S.A.S."
  for (const line of lines) {
    const m = line.match(/([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ&]+(?:\s+[A-Za-zÁÉÍÓÚÑáéíóúñ&]+){0,5})\s+S\.?\s?A\.?\s?S?\.?\s*(?:E[.\-\s]?S[.\-\s]?P)?/)
    if (m) return { value: m[0].trim(), confidence: 'media' }
  }
  return null
}

export function extractField(field, text) {
  const lines = toLines(text)
  if (field.type === 'moneyList') return extractMoneyList(field, lines)
  if (field.type === 'company') return extractCompany(lines)
  const found = searchField(field, lines)
  if (found) return found
  // Respaldo para el total: el monto más grande del recibo.
  if (field.id === 'total') {
    let best = null
    for (const m of text.matchAll(MONEY_RE)) {
      const n = parseMoney(m[0])
      if (n != null && n > 0 && (!best || n > best.value)) best = { value: n }
    }
    if (best) return { ...best, confidence: 'baja' }
  }
  return null
}

export function extractAll(fields, text) {
  const out = {}
  for (const f of fields) out[f.id] = extractField(f, text)
  return out
}
