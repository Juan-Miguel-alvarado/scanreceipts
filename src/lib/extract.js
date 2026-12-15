// Motor de reglas: busca cada campo en el texto del recibo, sin IA.
import { MONEY_RE, DATE_RE, parseMoney, parseDate, plain } from './normalize.js'

const UNIT_RE = /(\d+(?:[.,]\d+)?)\s*(m3|m³|mt3|metros cubicos|kwh|kw\/h|gal|galones|m 3)(?![a-z0-9])/i
const LOOKAHEAD = 2 // líneas siguientes donde se busca el valor si no está en la misma

export function toLines(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

// Busca la palabra clave como palabra completa (para que "total" no coincida con "subtotal").
function findKey(line, key) {
  const p = plain(line)
  const k = plain(key)
  let i = p.indexOf(k)
  while (i !== -1) {
    const before = p[i - 1]
    const after = p[i + k.length]
    if ((!before || !/[a-z]/.test(before)) && (!after || !/[a-z]/.test(after))) return i + k.length
    i = p.indexOf(k, i + 1)
  }
  return -1
}

function hasAvoid(line, field) {
  const p = plain(line)
  return (field.avoid || []).some((w) => p.includes(w))
}

function firstMoney(s) {
  for (const m of s.matchAll(MONEY_RE)) {
    const n = parseMoney(m[0])
    // ignora números sueltos pequeños sin "$" (probablemente no son plata)
    if (n != null && (Math.abs(n) >= 100 || m[0].includes('$'))) return { raw: m[0].trim(), value: n }
  }
  return null
}

function firstDate(s) {
  for (const m of s.matchAll(DATE_RE)) {
    const d = parseDate(m[0])
    if (d) return { raw: m[0], value: d }
  }
  return null
}

function readValue(field, s) {
  switch (field.type) {
    case 'money':
      return firstMoney(s)
    case 'date':
      return firstDate(s)
    case 'consumption': {
      const m = s.match(UNIT_RE)
      return m ? { raw: m[0], value: `${m[1].replace(',', '.')} ${m[2].toLowerCase().replace('³', '3')}` } : null
    }
    case 'text': {
      const clean = s.replace(/^[\s:#.\-–=]+/, '').trim()
      if (!clean) return null
      if (field.pattern) {
        const m = clean.match(field.pattern)
        return m ? { raw: m[1], value: m[1].trim() } : null
      }
      return { raw: clean, value: clean }
    }
    case 'auto':
      return firstMoney(s) || firstDate(s) || readValue({ type: 'text' }, s)
    default:
      return null
  }
}

// Busca un valor: primero en la misma línea después de la clave, luego en las siguientes.
function searchField(field, lines) {
  for (let k = 0; k < field.keys.length; k++) {
    for (let i = 0; i < lines.length; i++) {
      if (hasAvoid(lines[i], field)) continue
      const end = findKey(lines[i], field.keys[k])
      if (end === -1) continue
      const same = readValue(field, lines[i].slice(end))
      if (same) return { ...same, line: i, confidence: k < 3 ? 'alta' : 'media' }
      for (let j = 1; j <= LOOKAHEAD && i + j < lines.length; j++) {
        const next = readValue(field, lines[i + j])
        if (next) return { ...next, line: i + j, confidence: 'media' }
      }
    }
  }
  return null
}

function extractMoneyList(field, lines) {
  const items = []
  lines.forEach((line, i) => {
    if (!field.keys.some((k) => findKey(line, k) !== -1)) return
    const money = firstMoney(line) || (lines[i + 1] && firstMoney(lines[i + 1]))
    if (!money) return
    const label = line.replace(MONEY_RE, '').replace(/[:$]/g, '').trim()
    items.push({ label, amount: -Math.abs(money.value) })
  })
  if (!items.length) return null
  const total = items.reduce((a, b) => a + b.amount, 0)
  return { value: total, items, confidence: 'alta' }
}

function extractCompany(field, lines) {
  const top = lines.slice(0, 15)
  for (const line of top) {
    if (field.keys.some((k) => plain(line).includes(k)) && /[a-z]{3}/i.test(line)) {
      return { value: line, confidence: 'alta' }
    }
  }
  const guess = top.find((l) => /^[A-ZÁÉÍÓÚÑ .&]{5,}$/.test(l))
  return guess ? { value: guess, confidence: 'baja' } : null
}

export function extractField(field, text) {
  const lines = toLines(text)
  if (field.type === 'moneyList') return extractMoneyList(field, lines)
  if (field.type === 'company') return extractCompany(field, lines)
  const found = searchField(field, lines)
  if (found) return found
  // Respaldo para el total: el monto más grande del recibo.
  if (field.id === 'total') {
    let best = null
    for (const m of text.matchAll(MONEY_RE)) {
      const n = parseMoney(m[0])
      if (n != null && n > 0 && (!best || n > best.value)) best = { raw: m[0], value: n }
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
