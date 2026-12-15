# Extractor

Saca los datos de tus recibos de servicios (agua, luz, gas, internet…) en PDF o foto.
Tú eliges qué quieres sacar y la app te arma una tabla que puedes corregir y descargar en CSV o JSON.

## Cómo funciona

1. **Lee el archivo en tu navegador** (nada se sube a ningún servidor):
   - PDF con texto → `pdfjs-dist`
   - Foto o PDF escaneado → OCR con `tesseract.js` (español)
2. **Busca los campos con reglas** (sin IA, gratis): palabras clave como "total a pagar",
   "fecha límite", "subsidio", "descuento", más reglas para montos (`$ 45.300,00`), fechas y consumo (`m3`, `kWh`).
3. Cada valor trae un punto de color según qué tan segura está la app.
4. **Opcional:** si algo falta, el botón "Mejorar con IA" le pregunta solo esos campos a Claude Haiku
   (el modelo más barato). Necesitas poner tu API key en *Ajustes*.

## Campos

Total, fecha de emisión, vencimiento, periodo, consumo, descuentos/subsidios (con el detalle),
deuda anterior, referencia/contrato, empresa, titular, estrato. También puedes escribir un campo propio
tal como aparece en el recibo (ej. "alumbrado público").

## Uso

```bash
npm install
npm run dev     # abre la app
npm test        # pruebas del extractor
npm run build
```

Para agregar o mejorar reglas, edita `src/lib/fields.js` y añade un caso en `src/test/extract.test.js`.
