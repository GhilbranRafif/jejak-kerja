/** Membaca angka penting dari teks slip gaji. Hasilnya hanya usulan; pengguna selalu memeriksa ulang. */
export interface PayslipGuess {
  overtime_paid: number | null
  net_paid: number | null
  /** Bulan slip dalam bentuk YYYY-MM. */
  month: string | null
}

const MONTHS = [
  ['januari', 'jan', 'january'], ['februari', 'feb', 'pebruari', 'february'], ['maret', 'mar', 'march'], ['april', 'apr'],
  ['mei', 'may'], ['juni', 'jun', 'june'], ['juli', 'jul', 'july'], ['agustus', 'agu', 'agt', 'ags', 'aug', 'august'],
  ['september', 'sep', 'sept'], ['oktober', 'okt', 'oct', 'october'], ['november', 'nov', 'nop', 'nopember'], ['desember', 'des', 'dec', 'december'],
]

const OVERTIME = /lembur|over\s?time/i
const NET = /take\s?home|gaji bersih|upah bersih|penerimaan bersih|gaji diterima|total diterima|jumlah diterima|net(?:to)?\s?(?:pay|salary)?\b/i
/** 1.250.000 atau 1,250,000 atau 1250000, dengan sen opsional. */
const AMOUNT = /\d{1,3}(?:[.,]\s?\d{3})+(?![\d])(?:[.,]\d{2}(?!\d))?|\d{4,}/g

export function readPayslip(text: string): PayslipGuess {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)

  return {
    overtime_paid: amountNear(lines, OVERTIME),
    net_paid: amountNear(lines, NET),
    month: findMonth(text),
  }
}

/** Angka terakhir di baris yang cocok, atau di baris sesudahnya bila nilainya tercetak di bawah. */
function amountNear(lines: string[], label: RegExp): number | null {
  for (const [index, line] of lines.entries()) {
    if (!label.test(line)) continue
    const amount = lastAmount(line) ?? (/\d/.test(line) ? null : lastAmount(lines[index + 1] ?? ''))
    if (amount !== null) return amount
  }
  return null
}

function lastAmount(line: string): number | null {
  const matches = line.match(AMOUNT)
  if (!matches) return null
  const digits = matches[matches.length - 1].replace(/\s/g, '').replace(/[.,]\d{2}$/, '').replace(/[.,]/g, '')
  return Number(digits)
}

function findMonth(text: string): string | null {
  const lower = text.toLowerCase()
  for (const match of lower.matchAll(/([a-z]+)\s*[-/,]?\s*(20\d{2})/g)) {
    const index = MONTHS.findIndex((names) => names.includes(match[1]))
    if (index >= 0) return `${match[2]}-${String(index + 1).padStart(2, '0')}`
  }
  const numeric = lower.match(/\b(0?[1-9]|1[0-2])\s*[-/]\s*(20\d{2})\b/)
  return numeric ? `${numeric[2]}-${numeric[1].padStart(2, '0')}` : null
}

const READABLE_WIDTH = 1800

/** Foto kecil diperbesar dulu: angka mirip seperti 5 dan 9 sering tertukar pada huruf kecil. */
async function enlarge(image: File): Promise<File | HTMLCanvasElement> {
  const bitmap = await createImageBitmap(image)
  const scale = READABLE_WIDTH / bitmap.width
  if (scale <= 1) return image
  const canvas = Object.assign(document.createElement('canvas'), { width: READABLE_WIDTH, height: Math.round(bitmap.height * scale) })
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Mengenali teks sepenuhnya di perangkat; gambar tidak diunggah ke mana pun. */
export async function recognize(image: File, onProgress: (percent: number) => void): Promise<string> {
  const { createWorker, OEM } = await import('tesseract.js')
  // Model Inggris lebih tepat membaca angka daripada model Indonesia, dan label slip tetap terbaca.
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr',
    langPath: '/ocr',
    workerBlobURL: false,
    logger: ({ status, progress }) => {
      if (status === 'recognizing text') onProgress(Math.round(progress * 100))
    },
  })
  try {
    return (await worker.recognize(await enlarge(image))).data.text
  } finally {
    await worker.terminate()
  }
}
