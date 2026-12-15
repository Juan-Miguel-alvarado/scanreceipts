// Campos que el usuario puede pedir. Cada uno dice qué palabras buscar
// y qué tipo de valor esperar cerca de ellas.
//   type: money | date | consumption | text | moneyList

export const FIELDS = [
  {
    id: 'total',
    label: 'Total a pagar',
    type: 'money',
    keys: ['total a pagar', 'valor a pagar', 'total pagar', 'pague hasta', 'total factura', 'valor total', 'neto a pagar', 'total'],
  },
  {
    id: 'fecha',
    label: 'Fecha de emisión',
    type: 'date',
    keys: ['fecha de emision', 'fecha emision', 'fecha de expedicion', 'fecha factura', 'fecha de facturacion', 'expedida', 'fecha'],
    avoid: ['limite', 'vence', 'vencimiento', 'oportuno', 'corte', 'lectura', 'suspension', 'pague', 'pagar'],
  },
  {
    id: 'vencimiento',
    label: 'Fecha de vencimiento',
    type: 'date',
    keys: ['fecha limite de pago', 'fecha limite', 'pago oportuno', 'vence', 'vencimiento', 'pagar antes de', 'pague hasta'],
  },
  {
    id: 'periodo',
    label: 'Periodo facturado',
    type: 'text',
    keys: ['periodo facturado', 'periodo de consumo', 'periodo'],
    pattern: /([a-z]{3,10}\.?\s*\d{0,4}\s*(?:-|a|al)\s*[a-z0-9/ .-]{3,20})/i,
  },
  {
    id: 'consumo',
    label: 'Consumo',
    type: 'consumption',
    keys: ['consumo facturado', 'consumo del periodo', 'consumo total', 'consumo'],
  },
  {
    id: 'descuentos',
    label: 'Descuentos y subsidios',
    type: 'moneyList',
    keys: ['descuento', 'subsidio', 'saldo a favor', 'abono', 'bonificacion', 'rebaja', 'dcto'],
  },
  {
    id: 'deuda',
    label: 'Deuda / saldo anterior',
    type: 'money',
    avoid: ['favor'],
    keys: ['saldo anterior', 'deuda anterior', 'valor en mora', 'saldo pendiente', 'mora'],
  },
  {
    id: 'referencia',
    label: 'Referencia de pago / contrato',
    type: 'text',
    keys: ['referencia de pago', 'referencia', 'numero de contrato', 'contrato', 'cuenta contrato', 'nic', 'poliza', 'codigo de usuario', 'cuenta'],
    pattern: /([A-Z0-9][A-Z0-9-]{4,})/i,
  },
  {
    id: 'empresa',
    label: 'Empresa',
    type: 'company',
    keys: ['s.a. e.s.p', 'e.s.p', 'esp', 's.a.s', 's.a.'],
  },
  {
    id: 'titular',
    label: 'Titular',
    type: 'text',
    keys: ['suscriptor', 'titular', 'cliente', 'nombre', 'usuario'],
    pattern: /([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑa-záéíóúñ.]+(?:\s+[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑa-záéíóúñ.]+){1,4})/,
  },
  {
    id: 'estrato',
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
    type: 'auto',
    keys: [label],
    custom: true,
  }
}
