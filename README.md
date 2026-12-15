# Extractor

Lee tus recibos de servicios (agua, luz, gas, internet) y saca los datos que necesitas, sin copiar nada a mano.

![Demo de Extractor](docs/demo.gif)

*Los recibos del GIF son inventados.*

## Qué hace

- **Tú eliges qué sacar:** total a pagar, fecha límite, periodo, consumo, descuentos y subsidios, deuda anterior, referencia de pago, empresa, titular o estrato. También puedes agregar cualquier dato escribiéndolo como sale en el recibo (por ejemplo, "alumbrado público").
- **Lee PDF y fotos.** Los PDF con texto se leen directo. Las fotos y los PDF escaneados pasan por OCR en español.
- **Muchos recibos a la vez.** Suelta cientos de archivos: se leen en cola, uno por uno, con una barra de progreso. Al terminar te avisa cuántos hay que revisar.
- **Fácil de revisar.** Cada dato tiene un indicador de confianza (seguro, revisar, dudoso). Hay un filtro "Con dudas", un buscador, y puedes corregir cualquier valor con un clic.
- **Listo para Excel.** Descarga todo en CSV (con `;` para Excel en español) o en JSON.

## Sin IA y sin servidor

Todo pasa en tu navegador. Tus recibos no se suben a ningún lado.

1. **Lectura:** [`pdfjs-dist`](https://github.com/mozilla/pdf.js) saca el texto de los PDF y [`tesseract.js`](https://github.com/naptha/tesseract.js) hace el OCR de las imágenes.
2. **Búsqueda de datos:** un algoritmo de reglas (`src/lib/extract.js`) busca cada dato al lado de su título. Si el valor está en la fila de abajo, toma el que está en la misma columna, como pasa en muchos recibos colombianos. También reconoce montos (`$ 45.300,00`), fechas (`20 dic 2026`, `2026-11-28`), consumo (`m3`, `kWh`) y las empresas de servicios más comunes.

## Uso

```bash
npm install
npm run dev     # abre la app en http://localhost:5173
npm test        # pruebas del algoritmo
npm run build
```

Para probar con recibos propios desde la página de inicio, pon imágenes en `public/examples/` con los nombres `agua.jpg`, `luz.jpg` y `gas.jpg`. Esa carpeta está en `.gitignore` para que tus recibos nunca lleguen al repositorio.

## Mejorar las reglas

Las palabras que busca cada dato están en `src/lib/fields.js`. Si un recibo no sale bien:

1. Abre "Ver texto leído" en la app para ver qué leyó.
2. Agrega la palabra que usa ese recibo a las `keys` del dato.
3. Agrega un caso en `src/test/extract.test.js` y corre `npm test`.

## Stack

React 19, Vite, Tailwind CSS 4, shadcn/ui, pdf.js y Tesseract.js.
