// Convierte un archivo (PDF o imagen) en texto, todo en el navegador.
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

let ocrWorker = null
async function getOcr() {
  if (!ocrWorker) {
    const { createWorker } = await import('tesseract.js')
    ocrWorker = await createWorker('spa')
  }
  return ocrWorker
}

async function ocr(image) {
  const worker = await getOcr()
  const { data } = await worker.recognize(image)
  return data.text
}

// Arma líneas a partir de las piezas de texto del PDF, según su altura en la página.
function pageToText(items) {
  const rows = []
  for (const it of items) {
    if (!it.str?.trim()) continue
    const y = Math.round(it.transform[5])
    const x = it.transform[4]
    let row = rows.find((r) => Math.abs(r.y - y) <= 3)
    if (!row) rows.push((row = { y, parts: [] }))
    row.parts.push({ x, s: it.str })
  }
  rows.sort((a, b) => b.y - a.y)
  return rows.map((r) => r.parts.sort((a, b) => a.x - b.x).map((p) => p.s).join(' ')).join('\n')
}

async function renderThumb(page) {
  const viewport = page.getViewport({ scale: 0.5 })
  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height
  await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise
  return canvas.toDataURL("image/jpeg", 0.7)
}

export async function readFile(file, onStatus = () => {}) {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
    const pages = []
    const thumb = await renderThumb(await pdf.getPage(1))
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const text = pageToText((await page.getTextContent()).items)
      if (text.replace(/\s/g, '').length > 30) {
        pages.push(text)
        continue
      }
      // PDF escaneado: dibujar la página y pasarle OCR.
      onStatus(`Leyendo página ${i} con OCR…`)
      const viewport = page.getViewport({ scale: 2 })
      const canvas = document.createElement('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise
      pages.push(await ocr(canvas))
    }
    return { text: pages.join('\n'), method: 'PDF', thumb }
  }
  if (file.type.startsWith('image/')) {
    onStatus('Leyendo imagen con OCR…')
    return { text: await ocr(file), method: 'Foto (OCR)', thumb: URL.createObjectURL(file) }
  }
  if (file.type.startsWith('text/')) return { text: await file.text(), method: 'Texto', thumb: null }
  throw new Error('Formato no soportado. Usa PDF, JPG, PNG o TXT.')
}
