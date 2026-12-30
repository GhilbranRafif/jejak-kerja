import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Field, Loading, Notice, PageTitle } from '../components/ui'
import { cachedGet, messageOf } from '../lib/api'
import { todayIn, longDate, rupiah } from '../lib/format'
import { useWorkplace } from '../lib/session'
import type { HolidayAllowance } from '../lib/types'

/** Hari raya keagamaan menurut SKB hari libur 2026 dan 2027. */
const RELIGIOUS_HOLIDAYS = [
  { name: 'Idulfitri', dates: ['2026-03-21', '2027-03-10'] },
  { name: 'Natal', dates: ['2026-12-25', '2027-12-25'] },
  { name: 'Nyepi', dates: ['2026-03-19', '2027-03-08'] },
  { name: 'Waisak', dates: ['2026-05-31', '2027-05-20'] },
  { name: 'Imlek', dates: ['2026-02-17', '2027-02-06'] },
]

export default function HolidayAllowancePage() {
  const { employment } = useWorkplace()
  const today = todayIn(employment.timezone)
  const nextDate = (dates: string[]) => dates.find((date) => date >= today) ?? dates[dates.length - 1]
  const [date, setDate] = useState(() => nextDate(RELIGIOUS_HOLIDAYS[0].dates))
  const { data, error, isPending } = useQuery({
    queryKey: ['thr', employment.id, date],
    queryFn: () => cachedGet<HolidayAllowance>(`/api/employments/${employment.id}/holiday-allowance?holiday_date=${date}`),
    enabled: date !== '',
  })
  const picked = RELIGIOUS_HOLIDAYS.find((holiday) => holiday.dates.includes(date))

  return (
    <>
      <PageTitle title="THR">Tunjangan hari raya dihitung dari masa kerja dan upah sebulan, untuk hari raya agamamu.</PageTitle>
      <div className="grid items-start gap-8 lg:grid-cols-[22rem_1fr]">
        <div className="panel space-y-5">
          <Field label="Hari raya">
            {(control) => (
              <select {...control} value={picked?.name ?? ''} onChange={(event) => {
                const holiday = RELIGIOUS_HOLIDAYS.find((item) => item.name === event.target.value)
                if (holiday) setDate(nextDate(holiday.dates))
              }}>
                {!picked && <option value="">Tanggal lain</option>}
                {RELIGIOUS_HOLIDAYS.map((holiday) => <option key={holiday.name}>{holiday.name}</option>)}
              </select>
            )}
          </Field>
          <Field label="Tanggal hari raya" hint="Ubah kalau penetapan tanggalnya bergeser.">
            {(control) => <input {...control} type="date" required value={date} onChange={(event) => setDate(event.target.value)} />}
          </Field>
        </div>

        <section aria-live="polite">
          {isPending && date !== '' && <Loading label="Menghitung" />}
          {error && !data && <Notice tone="error">{messageOf(error)}</Notice>}
          {data && !data.eligible && <Notice>{data.explanation}</Notice>}
          {data?.eligible && (
            <div className="rounded-lg bg-card p-6">
              <p className="font-semibold">{data.is_estimate ? 'Perkiraan THR' : 'THR kamu'}</p>
              <p className="stamp text-5xl sm:text-6xl">{rupiah(data.amount)}</p>
              <dl className="mt-5 space-y-2 border-t border-rule pt-4">
                <Row label="Masa kerja">{data.service_months} bulan</Row>
                <Row label="Upah sebulan yang dipakai">{rupiah(data.monthly_wage)}</Row>
                <Row label="Paling lambat dibayar">{longDate(data.pay_by)}</Row>
                <Row label="Denda untuk perusahaan bila terlambat">{rupiah(data.late_fine)}</Row>
              </dl>
              <p className="mt-4">{data.explanation}</p>
              <p className="mt-2 text-sm">Dasar aturan: {data.regulation}.</p>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex flex-wrap justify-between gap-x-4"><dt>{label}</dt><dd className="font-semibold">{children}</dd></div>
}
