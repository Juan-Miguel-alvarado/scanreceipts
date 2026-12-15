import { describe, it, expect } from 'vitest'
import { extractAll } from '../lib/extract.js'
import { FIELDS, customField } from '../lib/fields.js'
import { parseMoney, parseDate } from '../lib/normalize.js'

const AGUA = `
AGUAS DEL VALLE S.A. E.S.P.
NIT 800.123.456-7
Suscriptor: MARIA PEREZ GOMEZ
Contrato: 1029384
Estrato: 3
Fecha de emisión: 02/12/2026
Periodo facturado: Nov 01 - Nov 30
Consumo facturado 18 m3
Acueducto $ 32.500,00
Alcantarillado $ 21.300,00
Subsidio acueducto -$ 6.500,00
Descuento pronto pago $ 1.200
Saldo anterior $ 0
Subtotal $ 54.000,00
Fecha límite de pago 20 dic 2026
TOTAL A PAGAR $ 46.100,00
`

const GAS = `
GASES DE LA CIUDAD S.A. E.S.P.
Cliente
CARLOS RUIZ
Cuenta contrato: GC-55821
Fecha factura 2026-11-28
Consumo 12,5 m³
Valor a pagar
$ 38.750
Vence: 15/12/2026
Alumbrado público $ 4.000
`

const pick = (ids) => FIELDS.filter((f) => ids.includes(f.id))

describe('normalize', () => {
  it('lee montos colombianos', () => {
    expect(parseMoney('$ 45.300,00')).toBe(45300)
    expect(parseMoney('45,300.50')).toBe(45300.5)
    expect(parseMoney('-$ 6.500')).toBe(-6500)
  })
  it('lee fechas', () => {
    expect(parseDate('02/12/2026')).toBe('2026-12-02')
    expect(parseDate('20 dic 2026')).toBe('2026-12-20')
    expect(parseDate('2026-11-28')).toBe('2026-11-28')
  })
})

describe('recibo de agua', () => {
  const r = extractAll(FIELDS, AGUA)
  it('saca los campos básicos', () => {
    expect(r.total.value).toBe(46100)
    expect(r.fecha.value).toBe('2026-12-02')
    expect(r.vencimiento.value).toBe('2026-12-20')
    expect(r.consumo.value).toBe('18 m3')
    expect(r.referencia.value).toBe('1029384')
    expect(r.estrato.value).toBe('3')
    expect(r.titular.value).toBe('MARIA PEREZ GOMEZ')
    expect(r.empresa.value).toContain('AGUAS DEL VALLE')
  })
  it('suma descuentos y subsidios', () => {
    expect(r.descuentos.items).toHaveLength(2)
    expect(r.descuentos.value).toBe(-7700)
  })
})

describe('recibo de gas (valores en la línea siguiente)', () => {
  const r = extractAll([...pick(['total', 'fecha', 'vencimiento', 'consumo', 'referencia', 'titular']), customField('alumbrado público')], GAS)
  it('saca los campos', () => {
    expect(r.total.value).toBe(38750)
    expect(r.fecha.value).toBe('2026-11-28')
    expect(r.vencimiento.value).toBe('2026-12-15')
    expect(r.consumo.value).toBe('12.5 m3')
    expect(r.referencia.value).toBe('GC-55821')
    expect(r.titular.value).toBe('CARLOS RUIZ')
    expect(r['custom:alumbrado público'].value).toBe(4000)
  })
})


describe('empresa', () => {
  it('no confunde "Río Claro" con la empresa Claro', () => {
    const r = extractAll(pick(['empresa']), 'AGUAS DEL RÍO CLARO S.A. E.S.P.\nTotal a pagar $ 10.000')
    expect(r.empresa.value).toContain('RÍO CLARO')
  })
})
