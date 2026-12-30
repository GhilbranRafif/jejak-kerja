import { ChevronLeft, ChevronRight, CloudOff } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { ClockPanel } from '../components/ClockPanel'
import { DayDialog } from '../components/DayDialog'
import { TimeCard } from '../components/TimeCard'
import { Loading, Notice } from '../components/ui'
import { todayIn, duration, monthLabel, monthRange, rupiah, shiftMonth, shortDate } from '../lib/format'
import { messageOf } from '../lib/api'
import { useWorkplace } from '../lib/session'
import { useSummary } from '../lib/use-summary'

const EVENT_NAMES = {
  clocked_in: 'Jam masuk', clocked_out: 'Jam pulang', shift_added: 'Tambah jam kerja', shift_corrected: 'Koreksi', shift_voided: 'Pembatalan',
}

export function CardPage() {
  const { employment, queue, discard } = useWorkplace()
  const [params, setParams] = useSearchParams()
  const today = todayIn(employment.timezone)
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.get('bulan') ?? '') ? params.get('bulan')! : today.slice(0, 7)
  const date = params.get('tanggal')
  const range = monthRange(month)
  const { data, error, isPending } = useSummary(employment.id, range)
  const waiting = queue.filter((event) => event.error === null)
  const refused = queue.filter((event) => event.error !== null)

  const open = (changes: { bulan?: string; tanggal?: string }) => setParams({ bulan: month, ...changes })

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[21rem_1fr] lg:gap-8">
      <div className="space-y-4 lg:sticky lg:top-6">
        <ClockPanel />

        {waiting.length > 0 && (
          <Notice>
            <p className="flex items-start gap-2">
              <CloudOff aria-hidden size={18} className="mt-0.5 shrink-0" />
              {waiting.length} catatan tersimpan di perangkat ini dan akan dikirim saat tersambung.
            </p>
          </Notice>
        )}
        {refused.map((event) => (
          <Notice key={event.order} tone="error">
            <p className="font-semibold">{EVENT_NAMES[event.type]} tidak tersimpan</p>
            <p>{event.error}</p>
            <button type="button" className="link min-h-11" onClick={() => discard(event.order)}>Hapus dari daftar</button>
          </Notice>
        ))}

        {data && (
          <dl className="panel space-y-3">
            <div>
              <dt>Upah lembur {monthLabel(month)}</dt>
              <dd className="stamp text-4xl text-red!">{rupiah(data.totals.amount)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-line/40 pt-3"><dt>Jam kerja</dt><dd className="font-semibold">{duration(data.totals.worked_minutes)}</dd></div>
            <div className="flex justify-between gap-3"><dt>Jam lembur</dt><dd className="font-semibold">{duration(data.totals.overtime_minutes)}</dd></div>
            {data.totals.days_without_order > 0 && (
              <div className="text-sm text-soft">
                <dt className="inline">Belum ada bukti perintah lembur: </dt>
                <dd className="inline">{data.totals.days_without_order} hari. Buka tanggalnya untuk melampirkan.</dd>
              </div>
            )}
          </dl>
        )}
      </div>

      <section aria-labelledby="judul-bulan">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h1 id="judul-bulan" className="text-2xl font-bold sm:text-3xl">{monthLabel(month)}</h1>
          <div className="flex gap-1">
            {month !== today.slice(0, 7) && <button type="button" className="link px-2" onClick={() => setParams({})}>Bulan ini</button>}
            <button type="button" className="grid size-12 cursor-pointer place-items-center rounded-md hover:bg-ink/8" aria-label="Bulan sebelumnya" onClick={() => open({ bulan: shiftMonth(month, -1) })}><ChevronLeft aria-hidden /></button>
            <button type="button" className="grid size-12 cursor-pointer place-items-center rounded-md hover:bg-ink/8" aria-label="Bulan berikutnya" onClick={() => open({ bulan: shiftMonth(month, 1) })}><ChevronRight aria-hidden /></button>
          </div>
        </div>

        {isPending && <Loading />}
        {error && !data && <Notice tone="error">{messageOf(error)}</Notice>}
        {data && (
          <>
            <div className="overflow-hidden rounded-lg">
              <TimeCard {...range} days={data.days} shifts={data.shifts} holidays={data.holidays} timezone={employment.timezone}
                caption={`Kartu kerja ${monthLabel(month)}`} onSelect={(tanggal) => open({ tanggal })} />
            </div>
            <p className="mt-3 text-sm text-soft">Ketuk tanggal untuk melihat hitungan, menambah jam, atau melampirkan bukti.</p>
            {data.week_warnings.map((warning) => (
              <div key={warning.week_start} className="mt-3">
                <Notice><strong>Minggu {shortDate(warning.week_start)}:</strong> {warning.message}</Notice>
              </div>
            ))}
          </>
        )}
      </section>

      {date && date.startsWith(month) && data && <DayDialog key={date} date={date} summary={data} onClose={() => open({})} />}
    </div>
  )
}
