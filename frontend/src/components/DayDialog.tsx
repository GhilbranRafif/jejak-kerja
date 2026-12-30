import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Paperclip, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { api, cachedGet, download, messageOf } from '../lib/api'
import { addDays, clock, todayIn, dateTime, decimal, duration, longDate, rupiah, toIso } from '../lib/format'
import { useWorkplace } from '../lib/session'
import type { Attachment, DaySummary, DayType, EvidenceKind, HistoryEvent, Shift, Summary } from '../lib/types'
import { Dialog, Field, Notice } from './ui'

const EVIDENCE_LABELS: Record<EvidenceKind, string> = {
  order: 'Perintah lembur',
  attendance: 'Absensi',
  other: 'Bukti lain',
}

type Editing = { shift: Shift; mode: 'correct' | 'void' } | { shift: null; mode: 'add' } | null

export function DayDialog({ date, summary, onClose }: { date: string; summary: Summary; onClose: () => void }) {
  const { employment, queue } = useWorkplace()
  const [editing, setEditing] = useState<Editing>(null)
  const day = summary.days.find((item) => item.date === date)
  const shifts = summary.shifts.filter((shift) => shift.work_date === date)
  const waiting = new Set(queue.filter((event) => event.error === null).map((event) => event.shift_id))
  const isFuture = date > todayIn(employment.timezone)

  return (
    <Dialog title={longDate(date)} onClose={onClose}>
      <div className="space-y-6">
        {summary.holidays[date] && <p className="-mt-2 font-semibold text-red">{summary.holidays[date]}</p>}

        {shifts.length === 0 && !editing && (
          <p>{isFuture ? 'Tanggal ini belum terjadi.' : 'Belum ada jam kerja di tanggal ini.'}</p>
        )}

        {shifts.map((shift) => (
          <section key={shift.id} aria-label="Jam kerja" className="panel">
            <p className="stamp text-3xl">
              {clock(shift.start_at, employment.timezone)}
              <span className="px-2 font-sans text-base font-normal text-soft">sampai</span>
              {shift.end_at ? clock(shift.end_at, employment.timezone) : '--:--'}
            </p>
            <p className="mt-1 text-soft">
              {shift.end_at ? `Istirahat ${duration(shift.break_minutes)}. ` : 'Belum dicatat pulang. '}
              {shift.source === 'manual' ? 'Ditambahkan manual.' : 'Dicatat langsung.'}
              {shift.is_corrected && ' Pernah dikoreksi.'}
              {waiting.has(shift.id) && ' Ada perubahan yang menunggu dikirim.'}
            </p>
            {shift.note && <p className="mt-2">{shift.note}</p>}
            {editing?.shift?.id !== shift.id && (
              <div className="mt-2 flex gap-5">
                <button type="button" className="link min-h-11" onClick={() => setEditing({ shift, mode: 'correct' })}>Koreksi jam</button>
                <button type="button" className="link min-h-11" onClick={() => setEditing({ shift, mode: 'void' })}>Batalkan catatan</button>
              </div>
            )}
            {editing?.shift?.id === shift.id && editing.mode === 'correct' && <ShiftForm date={date} shift={shift} onDone={() => setEditing(null)} />}
            {editing?.shift?.id === shift.id && editing.mode === 'void' && <VoidForm shift={shift} onDone={() => setEditing(null)} />}
            <Evidence shift={shift} />
            <History shiftId={shift.id} />
          </section>
        ))}

        {editing?.mode === 'add'
          ? <section className="panel"><h2 className="text-lg font-bold">Tambah jam kerja</h2><ShiftForm date={date} shift={null} onDone={() => setEditing(null)} /></section>
          : !isFuture && !editing && (
            <button type="button" className={`button ${shifts.length ? 'button-plain' : 'button-primary'}`} onClick={() => setEditing({ shift: null, mode: 'add' })}>
              {shifts.length ? 'Tambah jam kerja lain' : 'Tambah jam kerja'}
            </button>
          )}

        {day && <Calculation day={day} />}
      </div>
    </Dialog>
  )
}

function Calculation({ day }: { day: DaySummary }) {
  return (
    <section>
      <h2 className="text-lg font-bold">Hitungan</h2>
      <p className="mt-1">{day.day_type_label}. Bekerja {duration(day.worked_minutes)}, lembur {duration(day.overtime_minutes)}.</p>

      {day.lines.length > 0 && (
        <table className="mt-3 w-full">
          <caption className="sr-only">Rincian upah lembur</caption>
          <thead className="text-left text-sm text-soft">
            <tr><th scope="col" className="pb-1 font-normal">Jam lembur</th><th scope="col" className="font-normal">Lama</th><th scope="col" className="text-right font-normal">Dikali upah sejam</th></tr>
          </thead>
          <tbody>
            {day.lines.map((line) => (
              <tr key={line.label} className="border-t border-line/50">
                <th scope="row" className="py-2 text-left font-normal">{line.label}</th>
                <td>{duration(line.minutes)}</td>
                <td className="text-right">{decimal(line.multiplier)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-ink">
              <th scope="row" colSpan={2} className="py-2 text-left">Upah lembur</th>
              <td className="stamp text-right text-2xl text-red!">{rupiah(day.amount)}</td>
            </tr>
          </tfoot>
        </table>
      )}

      {day.overtime_minutes > 0 && (
        <details className="mt-2">
          <summary className="link min-h-11 content-center">Dari mana angkanya</summary>
          <div className="space-y-2 pb-2">
            <p>{day.basis_explanation}</p>
            <p>Upah sejam: {rupiah(day.monthly_basis)} dibagi 173 = {rupiah(Math.round(day.hourly_wage))}.</p>
            <p>Dasar aturan: {day.article}, {day.basis_article}.</p>
            {day.basis_caution && <p>{day.basis_caution}</p>}
          </div>
        </details>
      )}

      <div className="mt-2 space-y-2">
        {day.warnings.map((warning) => <Notice key={warning}>{warning}</Notice>)}
        {day.overtime_minutes > 0 && !day.has_order_evidence && (
          <Notice>Lembur perlu perintah tertulis dari perusahaan ({day.order_article}). Lampirkan surat tugas atau tangkapan layar pesan atasan.</Notice>
        )}
      </div>
    </section>
  )
}

function ShiftForm({ date, shift, onDone }: { date: string; shift: Shift | null; onDone: () => void }) {
  const { employment, record } = useWorkplace()
  const { timezone } = employment
  const [start, setStart] = useState(shift ? clock(shift.start_at, timezone) : '08:00')
  const [end, setEnd] = useState(shift?.end_at ? clock(shift.end_at, timezone) : shift ? '' : '17:00')
  const [rest, setRest] = useState(shift?.end_at ? shift.break_minutes : employment.default_break_minutes)
  const [dayType, setDayType] = useState<DayType | ''>(shift?.day_type ?? '')
  const [note, setNote] = useState(shift?.note ?? '')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string>()
  const overnight = end !== '' && end <= start

  async function save() {
    const start_at = toIso(date, start, timezone)
    const end_at = end === '' ? undefined : toIso(overnight ? addDays(date, 1) : date, end, timezone)
    if (end_at && Date.parse(end_at) - Date.parse(start_at) <= rest * 60_000) return setError('Waktu istirahat lebih lama dari waktu kerja.')
    if (Date.parse(end_at ?? start_at) > Date.now() + 60_000) return setError('Jam ini belum terjadi.')

    await record({
      shift_id: shift?.id ?? crypto.randomUUID(),
      type: shift ? 'shift_corrected' : 'shift_added',
      payload: { start_at, ...(end_at && { end_at, break_minutes: rest }), day_type: dayType || null, note: note.trim() || null },
      reason: shift ? reason.trim() : null,
    })
    onDone()
  }

  return (
    <form className="mt-3 space-y-4" onSubmit={(event) => { event.preventDefault(); void save() }}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Masuk">{(control) => <input {...control} type="time" required value={start} onChange={(event) => setStart(event.target.value)} />}</Field>
        <Field label="Pulang" hint={overnight ? 'Keesokan harinya' : undefined}>
          {(control) => <input {...control} type="time" required={!shift || shift.end_at !== null} value={end} onChange={(event) => setEnd(event.target.value)} />}
        </Field>
      </div>
      <Field label="Istirahat (menit)">
        {(control) => <input {...control} type="number" inputMode="numeric" min={0} max={480} required value={rest} onChange={(event) => setRest(event.target.valueAsNumber || 0)} />}
      </Field>
      <Field label="Jenis hari" hint="Ubah hanya kalau jadwalmu bergeser, misalnya tukar libur.">
        {(control) => (
          <select {...control} value={dayType} onChange={(event) => setDayType(event.target.value as DayType | '')}>
            <option value="">Ikuti jadwal dan kalender libur</option>
            <option value="workday">Hari kerja</option>
            <option value="rest_day">Hari istirahat mingguan</option>
            <option value="public_holiday">Hari libur resmi</option>
          </select>
        )}
      </Field>
      <Field label="Catatan (boleh kosong)">
        {(control) => <input {...control} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />}
      </Field>
      {shift && (
        <Field label="Alasan koreksi" hint="Jam yang lama tetap tersimpan di riwayat.">
          {(control) => <input {...control} required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />}
        </Field>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex gap-3">
        <button className="button button-primary">{shift ? 'Simpan koreksi' : 'Simpan jam kerja'}</button>
        <button type="button" className="button button-plain" onClick={onDone}>Kembali</button>
      </div>
    </form>
  )
}

function VoidForm({ shift, onDone }: { shift: Shift; onDone: () => void }) {
  const { record } = useWorkplace()
  const [reason, setReason] = useState('')

  return (
    <form className="mt-3 space-y-4" onSubmit={async (event) => {
      event.preventDefault()
      await record({ shift_id: shift.id, type: 'shift_voided', payload: {}, reason: reason.trim() })
      onDone()
    }}>
      <Field label="Alasan pembatalan" hint="Catatan ini tidak lagi dihitung, tetapi tetap ada di riwayat.">
        {(control) => <input {...control} required maxLength={500} autoFocus value={reason} onChange={(event) => setReason(event.target.value)} />}
      </Field>
      <div className="flex gap-3">
        <button className="button button-danger">Batalkan catatan</button>
        <button type="button" className="button button-plain" onClick={onDone}>Kembali</button>
      </div>
    </form>
  )
}

function Evidence({ shift }: { shift: Shift }) {
  const { employment } = useWorkplace()
  const client = useQueryClient()
  const inputId = useId()
  const [kind, setKind] = useState<EvidenceKind>('order')
  const base = `/api/employments/${employment.id}`
  const refresh = () => client.invalidateQueries()

  const upload = useMutation({
    mutationFn: (file: File) => {
      const body = new FormData()
      body.set('kind', kind)
      body.set('file', file)
      return api('POST', `${base}/shifts/${shift.id}/attachments`, body)
    },
    onSuccess: refresh,
  })
  const remove = useMutation({ mutationFn: (item: Attachment) => api('DELETE', `${base}/attachments/${item.id}`), onSuccess: refresh })
  const open = useMutation({ mutationFn: (item: Attachment) => download(`${base}/attachments/${item.id}`, item.original_name) })
  const failure = upload.error ?? remove.error ?? open.error

  return (
    <div className="mt-4 border-t border-line/50 pt-3">
      <h2 className="font-bold">Bukti</h2>
      <ul>
        {shift.attachments?.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-2">
            <button type="button" className="link flex min-h-11 min-w-0 items-center gap-2 text-left" onClick={() => open.mutate(item)}>
              <Paperclip aria-hidden size={16} className="shrink-0" />
              <span className="truncate">{item.original_name}</span>
              <span className="shrink-0 font-normal text-soft">({EVIDENCE_LABELS[item.kind]})</span>
            </button>
            <button type="button" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-ink/8" aria-label={`Hapus ${item.original_name}`}
              disabled={remove.isPending} onClick={() => confirm(`Hapus ${item.original_name}? Berkasnya tidak bisa dikembalikan.`) && remove.mutate(item)}>
              <Trash2 aria-hidden size={18} />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <select aria-label="Jenis bukti" className="control w-auto! grow" value={kind} onChange={(event) => setKind(event.target.value as EvidenceKind)}>
          {Object.entries(EVIDENCE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <label htmlFor={inputId} className="button button-plain has-focus-visible:outline-3">
          {upload.isPending ? 'Mengunggah...' : 'Pilih berkas'}
          <input id={inputId} type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={upload.isPending}
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) upload.mutate(file)
            }} />
        </label>
      </div>
      <p className="mt-1 text-sm text-soft">Foto atau PDF, paling besar 5 MB.</p>
      {failure && <div className="mt-2"><Notice tone="error">{messageOf(failure)}</Notice></div>}
    </div>
  )
}

function History({ shiftId }: { shiftId: string }) {
  const { employment } = useWorkplace()
  const [open, setOpen] = useState(false)
  const { data, error } = useQuery({
    queryKey: ['events', employment.id, shiftId],
    queryFn: () => cachedGet<{ data: HistoryEvent[] }>(`/api/employments/${employment.id}/events?shift_id=${shiftId}`),
    enabled: open,
  })

  return (
    <details className="mt-3 border-t border-line/50 pt-1" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="link min-h-11 content-center">Riwayat perubahan</summary>
      {error && <Notice tone="error">{messageOf(error)}</Notice>}
      <ol className="space-y-2">
        {data?.data.map((event) => (
          <li key={event.sequence}>
            <span className="font-semibold">{event.label}</span>, {dateTime(event.device_at, employment.timezone)}
            {event.late_minutes > 5 && <span className="text-soft"> (diterima server {dateTime(event.received_at, employment.timezone)})</span>}
            {event.reason && <span className="block text-soft">Alasan: {event.reason}</span>}
          </li>
        ))}
      </ol>
    </details>
  )
}
