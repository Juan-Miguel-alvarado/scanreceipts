// Respaldo opcional: pide a Claude Haiku (modelo barato) solo los campos que faltan.
// Se envía únicamente el texto del recibo, no la imagen.
export const AI_MODEL = 'claude-haiku-5-5'

export async function aiExtract({ apiKey, text, fields }) {
  const list = fields.map((f) => `- "${f.id}": ${f.label}`).join('\n')
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: AI_MODEL,
      max_tokens: 600,
      messages: [
        {
          role: 'user',
          content:
            `Este es el texto de un recibo de servicios. Extrae estos campos:\n${list}\n\n` +
            'Responde solo con un objeto JSON {"id": valor}. Montos como número, fechas como AAAA-MM-DD, ' +
            'descuentos como número negativo total. Usa null si no aparece.\n\n<recibo>\n' +
            text.slice(0, 12000) +
            '\n</recibo>',
        },
      ],
    }),
  })
  if (!res.ok) throw new Error(`Error de la IA (${res.status}): ${(await res.text()).slice(0, 200)}`)
  const data = await res.json()
  const raw = data.content?.find((c) => c.type === 'text')?.text || '{}'
  const json = raw.match(/\{[\s\S]*\}/)
  return json ? JSON.parse(json[0]) : {}
}
