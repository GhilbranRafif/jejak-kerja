import type { Timezone } from './types'

/** Tiga zona waktu Indonesia tidak mengenal waktu musim panas, jadi selisihnya tetap. */
const OFFSETS: Record<Timezone, string> = {
  'Asia/Jakarta': '+07:00',
  'Asia/Makassar': '+08:00',
  'Asia/Jayapura': '+09:00',
}

export const TIMEZONES: { value: Timezone; label: string }[] = [
  { value: 'Asia/Jakarta', label: 'WIB' },
  { value: 'Asia/Makassar', label: 'WITA' },
  { value: 'Asia/Jayapura', label: 'WIT' },
]

export const DAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

const rupiahFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

export const rupiah = (amount: number) => `${amount < 0 ? '-' : ''}Rp${rupiahFormat.format(Math.abs(amount))}`

export const thousands = (amount: number) => rupiahFormat.format(amount)

export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} mnt`
  return rest === 0 ? `${hours} jam` : `${hours} jam ${rest} mnt`
}

export const decimal = (value: number) => value.toLocaleString('id-ID')

/** Jam menurut tempat kerja, bukan menurut perangkat. */
export function clock(iso: string, timezone: Timezone): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: timezone }).format(new Date(iso))
}

/** Tanggal YYYY-MM-DD menurut tempat kerja. */
export function dateIn(moment: Date, timezone: Timezone): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(moment)
}

export function toIso(date: string, time: string, timezone: Timezone): string {
  return new Date(`${date}T${time}:00${OFFSETS[timezone]}`).toISOString()
}

const asUtc = (date: string) => new Date(`${date}T00:00:00Z`)

export function addDays(date: string, days: number): string {
  const next = asUtc(date)
  next.setUTCDate(next.getUTCDate() + days)
  return next.toISOString().slice(0, 10)
}

/** 1 = Senin sampai 7 = Minggu. */
export const isoWeekday = (date: string) => asUtc(date).getUTCDay() || 7

export function longDate(date: string): string {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(asUtc(date))
}

export function shortDate(date: string): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(asUtc(date))
}

export function monthLabel(month: string): string {
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(asUtc(`${month}-01`))
}

export function dateTime(iso: string, timezone: Timezone): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: timezone }).format(new Date(iso))
}

export function monthRange(month: string): { from: string; to: string } {
  const [year, index] = month.split('-').map(Number)
  const last = new Date(Date.UTC(year, index, 0)).getUTCDate()
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` }
}

export function shiftMonth(month: string, by: number): string {
  const [year, index] = month.split('-').map(Number)
  return new Date(Date.UTC(year, index - 1 + by, 1)).toISOString().slice(0, 7)
}

export function daysBetween(from: string, to: string): string[] {
  const days: string[] = []
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day)
  return days
}

export const todayIn = (timezone: Timezone) => dateIn(new Date(), timezone)
