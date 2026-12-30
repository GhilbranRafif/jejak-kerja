import { useEffect, useState } from 'react'
import { clock, dateIn, duration, longDate, TIMEZONES } from '../lib/format'
import { useWorkplace } from '../lib/session'

const LONG_SHIFT_MINUTES = 16 * 60

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return now
}

export function ClockPanel() {
  const { employment, openShift, record } = useWorkplace()
  const [busy, setBusy] = useState(false)
  const now = useNow()
  const { timezone } = employment
  const elapsed = openShift ? Math.max(0, Math.floor((now.getTime() - Date.parse(openShift.start_at)) / 60_000)) : 0

  async function punch() {
    setBusy(true)
    const moment = new Date().toISOString()
    try {
      if (openShift) {
        // Istirahat bawaan hanya dipotong bila waktu kerjanya memang cukup panjang.
        const break_minutes = elapsed > 4 * 60 ? employment.default_break_minutes : 0
        await record({ shift_id: openShift.id, type: 'clocked_out', payload: { end_at: moment, break_minutes } })
      } else {
        await record({ shift_id: crypto.randomUUID(), type: 'clocked_in', payload: { start_at: moment } })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Catat jam" className="on-violet rounded-lg bg-violet p-5 text-white">
      <p>{longDate(dateIn(now, timezone))}</p>
      <p className="my-1 font-stamp text-7xl leading-none font-black">
        {clock(now.toISOString(), timezone)}
        <span className="ml-2 font-sans text-base font-normal">{TIMEZONES.find((zone) => zone.value === timezone)?.label}</span>
      </p>
      <p role="status" className="min-h-12 pt-2 text-white/85">
        {openShift && elapsed < 1
          ? `Masuk pukul ${clock(openShift.start_at, timezone)} sudah dicatat. Tombol pulang aktif satu menit lagi.`
          : openShift
          ? <>Masuk pukul {clock(openShift.start_at, timezone)}, sudah {duration(elapsed)}.{elapsed > LONG_SHIFT_MINUTES && ' Lupa mencatat pulang? Catat sekarang, lalu koreksi jamnya lewat kartu.'}</>
          : 'Kamu belum mencatat jam masuk.'}
      </p>
      <button type="button" disabled={busy || (openShift !== null && elapsed < 1)} onClick={punch}
        className={`button mt-2 min-h-16 w-full text-xl ${openShift ? 'bg-red text-white hover:brightness-110' : 'bg-white text-violet hover:bg-card'}`}>
        {openShift ? 'Catat pulang' : 'Catat masuk'}
      </button>
    </section>
  )
}
