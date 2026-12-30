// Menyalin mesin OCR ke public/ocr supaya dilayani dari domain sendiri:
// foto slip dan data pembacanya tidak menyentuh server pihak lain.
import { cpSync, mkdirSync } from 'node:fs'

const modules = 'node_modules'
const target = 'public/ocr'
mkdirSync(target, { recursive: true })

cpSync(`${modules}/tesseract.js/dist/worker.min.js`, `${target}/worker.min.js`)
cpSync(`${modules}/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz`, `${target}/eng.traineddata.gz`)
for (const variant of ['lstm', 'simd-lstm', 'relaxedsimd-lstm']) {
  cpSync(`${modules}/tesseract.js-core/tesseract-core-${variant}.wasm.js`, `${target}/tesseract-core-${variant}.wasm.js`)
}
