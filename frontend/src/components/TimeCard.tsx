import { clock, daysBetween, decimal, isoWeekday, longDate, thousands } from '../lib/format'
import type { DaySummary, Shift, Timezone } from '../lib/types'

const SHORT_DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

export interface CardProps {
  from: string
  to: string
  days: Pick<DaySummary, 'date' | 'overtime_minutes' | 'amount'>[]
  shifts: Pick<Shift, 'id' | 'work_date' | 'start_at' | 'end_at' | 'source' | 'is_corrected'>[]
  holidays: Record<string, string>
  timezone: Timezone
  caption: string
  onSelect?: (date: string) => void
  /** Tanggal yang jam pulangnya dianimasikan seperti baru dicap. */
  stamped?: string
}

const hours = (minutes: number) => decimal(Math.round(minutes / 6) / 10)

export function TimeCard({ from, to, days, shifts, holidays, timezone, caption, onSelect, stamped }: CardProps) {
  const summaries = new Map(days.map((day) => [day.date, day]))
  const byDate = Map.groupBy(shifts, (shift) => shift.work_date)

  return (
    <table className="timecard">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className="w-[5rem]">Tanggal</th>
          <th scope="col">Masuk</th>
          <th scope="col">Pulang</th>
          <th scope="col" className="text-right! max-sm:whitespace-normal!">Lembur<span className="max-sm:hidden"> (jam)</span></th>
          <th scope="col" className="text-right! max-sm:hidden">Upah lembur (Rp)</th>
        </tr>
      </thead>
      <tbody>
        {daysBetween(from, to).map((date) => {
          const day = summaries.get(date)
          const dayShifts = byDate.get(date) ?? []
          const weekday = isoWeekday(date)
          const isRed = weekday === 7 || date in holidays
          const label = (
            <>
              <span className="inline-block w-6 text-right text-lg font-bold">{Number(date.slice(8))}</span>{' '}
              <span className="text-sm">{SHORT_DAYS[weekday - 1]}</span>
            </>
          )

          return (
            <tr key={date} className={weekday === 1 ? 'week-start' : undefined}>
              <th scope="row" title={holidays[date]} className={`p-0! text-left font-normal ${isRed ? 'text-red' : ''}`}>
                {onSelect ? (
                  <button type="button" onClick={() => onSelect(date)} className="flex size-full min-h-10 cursor-pointer items-center gap-1 px-1.5"
                    aria-label={`Buka ${longDate(date)}${holidays[date] ? `, ${holidays[date]}` : ''}`}>
                    {label}
                  </button>
                ) : <span className="px-1.5">{label}</span>}
              </th>
              <td>
                {dayShifts.map((shift) => <div key={shift.id} className="stamp">{clock(shift.start_at, timezone)}</div>)}
              </td>
              <td>
                {dayShifts.map((shift) => (
                  <div key={shift.id} className="stamp">
                    {shift.end_at ? <span className={date === stamped ? 'just-stamped' : undefined}>{clock(shift.end_at, timezone)}</span> : '--:--'}
                    {(shift.source === 'manual' || shift.is_corrected) && (
                      <span className="ml-1.5 align-middle font-sans text-xs font-normal tracking-normal text-soft">
                        {shift.is_corrected ? 'dikoreksi' : 'manual'}
                      </span>
                    )}
                  </div>
                ))}
              </td>
              <td className="stamp text-right text-red!">{day?.overtime_minutes ? hours(day.overtime_minutes) : ''}</td>
              <td className="stamp text-right text-red! max-sm:hidden">{day?.amount ? thousands(day.amount) : ''}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
