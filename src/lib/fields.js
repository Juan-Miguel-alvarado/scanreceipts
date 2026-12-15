// Campos que el usuario puede pedir. Cada uno dice qué palabras buscar
// y qué tipo de valor esperar cerca de ellas.
//   type: money | date | consumption | text | moneyList

export const FIELDS = [
  {
    id: 'total',
    group: 'Pagos',
    label: 'Total a pagar',
    type: 'money',
    keys: ['total a pagar', 'valor a pagar', 'total pagar', 'pague hasta', 'total factura', 'valor total', 'neto a pagar', 'total'],
  },
  {
    id: 'fecha',
    group: 'Fechas',
    label: 'Fecha de emisión',
    type: 'date',
    keys: ['fecha de emision', 'fecha emision', 'fecha de expedicion', 'fecha factura', 'fecha de facturacion', 'expedida', 'fecha'],
    avoid: ['limite', 'vence', 'vencimiento', 'oportuno', 'corte', 'lectura', 'suspension', 'pague', 'pagar'],
  },
  {
    id: 'vencimiento',
    group: 'Fechas',
    label: 'Fecha de vencimiento',
    type: 'date',
    keys: ['fecha limite de pago', 'fecha maxima de pago', 'fecha de vencimiento', 'fecha limite', 'pago oportuno', 'de pago opor', 'pago opor', 'vence', 'vencimiento', 'pagar antes de', 'pague hasta'],
  },
  {
    id: 'periodo',
    group: 'Fechas',
    label: 'Periodo facturado',
    type: 'text',
    keys: ['periodo facturado', 'periodo de consumo', 'periodo'],
    pattern: /(\d{1,2}\/\d{1,2}\/\d{2,4}\s*-\s*\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}\/[a-z]{3,10}|[a-z]{3,10}\.?\s+\d{1,2}\s*-\s*[a-z]{3,10}\.?\s+\d{1,2}|(?:ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*\.?\s*\d{4})/i,
  },
  {
    id: 'consumo',
    group: 'Consumo',
    label: 'Consumo',
    type: 'consumption',
    keys: ['consumo total facturado', 'consumo facturado', 'consumo del periodo', 'consumo total', 'consumo'],
  },
  {
    id: 'descuentos',
    group: 'Pagos',
    label: 'Descuentos y subsidios',
    type: 'moneyList',
    keys: ['descuento', 'subsidio', 'saldo a favor', 'abono', 'bonificacion', 'rebaja', 'dcto'],
  },
  {
    id: 'deuda',
    group: 'Pagos',
    label: 'Deuda / saldo anterior',
    type: 'money',
    avoid: ['favor'],
    keys: ['saldo anterior', 'deuda anterior', 'valor en mora', 'saldo pendiente', 'mora'],
  },
  {
    id: 'referencia',
    group: 'Cliente',
    label: 'Referencia de pago / contrato',
    type: 'text',
    keys: ['referencia de pago', 'referencia', 'numero de contrato', 'contrato', 'cuenta contrato', 'nic', 'poliza', 'codigo de usuario', 'cuenta'],
    pattern: /\b([A-Z]{0,4}-?\d[\d-]{4,})/i,
  },
  {
    id: 'empresa',
    group: 'Cliente',
    label: 'Empresa',
    type: 'company',
    keys: ['s.a. e.s.p', 'e.s.p', 'esp', 's.a.s', 's.a.'],
  },
  {
    id: 'titular',
    group: 'Cliente',
    label: 'Titular',
    type: 'name',
    keys: ['nombre del cliente', 'titular de pago', 'suscriptor', 'titular', 'cliente', 'nombre', 'usuario'],
  },
  {
    id: 'estrato',
    group: 'Cliente',
    label: 'Estrato',
    type: 'text',
    keys: ['estrato'],
    pattern: /\b([1-6])\b/,
  },
]

// Campo personalizado escrito por el usuario (ej. "alumbrado público").
// Busca la etiqueta y toma lo que haya a su lado.
export function customField(label) {
  return {
    id: 'custom:' + label,
    label,
    group: 'Tus campos',
    type: 'auto',
    keys: [label],
    custom: true,
  }
}
