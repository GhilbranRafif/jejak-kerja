import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Camera } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Field, Loading, MoneyInput, Notice, PageTitle } from '../components/ui'
import { api, cachedGet, messageOf } from '../lib/api'
import { todayIn, duration, monthRange, rupiah, shiftMonth, shortDate } from '../lib/format'
import { readPayslip, recognize } from '../lib/payslip-reader'
import { useWorkplace } from '../lib/session'
import type { Payslip } from '../lib/types'

export default function PayslipPage() {
  const { employment } = useWorkplace()
  const path = `/api/employments/${employment.id}/payslips`
  const { data, error, isPending } = useQuery({ queryKey: ['payslips', employment.id], queryFn: () => cachedGet<Payslip[]>(path) })

  return (
    <>
      <PageTitle title="Slip gaji">Isi lembur yang dibayar di slip, lalu bandingkan dengan hitungan dari catatan jam kerjamu.</PageTitle>
      <div className="grid items-start gap-8 lg:grid-cols-[22rem_1fr]">
        <PayslipForm path={path} />
        <section aria-labelledby="judul-slip">
          <h2 id="judul-slip" className="mb-3 text-xl font-bold">Perbandingan</h2>
          {isPending && <Loading />}
          {error && !data && <Notice tone="error">{messageOf(error)}</Notice>}
          {data?.length === 0 && <p className="text-soft">Belum ada slip. Hasil perbandingannya muncul di sini setelah kamu menyimpan slip pertama.</p>}
          <ul className="space-y-4">{data?.map((slip) => <SlipItem key={slip.id} slip={slip} path={path} />)}</ul>
        </section>
      </div>
    </>
  )
}

function SlipItem({ slip, path }: { slip: Payslip; path: string }) {
  const client = useQueryClient()
  const remove = useMutation({
    mutationFn: () => api('DELETE', `${path}/${slip.id}`),
    onSuccess: () => client.invalidateQueries({ queryKey: ['payslips'] }),
  })
  const max = Math.max(slip.expected_overtime, slip.overtime_paid, 1)
  const isShort = slip.difference > 0

  return (
    <li className="panel">
      <h3 className="text-lg font-bold">{shortDate(slip.period_start)} sampai {shortDate(slip.period_end)}</h3>
      <dl className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2">
        {([['Hitungan catatanmu', slip.expected_overtime, 'bg-violet'], ['Dibayar di slip', slip.overtime_paid, 'bg-line']] as const).map(([label, amount, color]) => (
          <div key={label} className="contents">
            <dt>{label}</dt>
            <dd aria-hidden className="h-4"><div className={`h-full rounded-xs ${color}`} style={{ width: `${(amount / max) * 100}%` }} /></dd>
            <dd className="text-right font-semibold">{rupiah(amount)}</dd>
          </div>
        ))}
      </dl>
      <p className={`mt-3 text-lg font-bold ${isShort ? 'text-red' : ''}`}>
        {isShort ? `Kurang ${rupiah(slip.difference)}` : slip.difference === 0 ? 'Sesuai' : `Dibayar lebih ${rupiah(-slip.difference)}`}
      </p>
      <p className="text-soft">
        Dari {duration(slip.overtime_minutes)} lembur yang tercatat.
        {isShort && ' Selisih bisa juga karena periode potong gaji berbeda, jadi cocokkan tanggalnya sebelum bertanya ke HRD.'}
      </p>
      {slip.note && <p className="mt-1">{slip.note}</p>}
      <button type="button" className="link min-h-11" disabled={remove.isPending} onClick={() => confirm('Hapus slip ini?') && remove.mutate()}>Hapus slip</button>
      {remove.isError && <Notice tone="error">{messageOf(remove.error)}</Notice>}
    </li>
  )
}

function PayslipForm({ path }: { path: string }) {
  const { employment } = useWorkplace()
  const client = useQueryClient()
  const inputId = useId()
  const [period, setPeriod] = useState(() => monthRange(shiftMonth(todayIn(employment.timezone).slice(0, 7), -1)))
  const [overtimePaid, setOvertimePaid] = useState<number | null>(null)
  const [netPaid, setNetPaid] = useState<number | null>(null)
  const [preview, setPreview] = useState<string>()
  const [progress, setProgress] = useState<number>()

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const read = useMutation({
    mutationFn: async (image: File) => {
      setPreview(URL.createObjectURL(image))
      setProgress(0)
      return readPayslip(await recognize(image, setProgress))
    },
    onSuccess: (guess) => {
      if (guess.overtime_paid !== null) setOvertimePaid(guess.overtime_paid)
      if (guess.net_paid !== null) setNetPaid(guess.net_paid)
      if (guess.month) setPeriod(monthRange(guess.month))
    },
    onSettled: () => setProgress(undefined),
  })
  const save = useMutation({
    mutationFn: () => api('POST', path, { period_start: period.from, period_end: period.to, overtime_paid: overtimePaid ?? 0, net_paid: netPaid, note: null }),
    onSuccess: () => {
      setOvertimePaid(null)
      setNetPaid(null)
      setPreview(undefined)
      read.reset()
      return client.invalidateQueries({ queryKey: ['payslips'] })
    },
  })

  return (
    <form className="panel space-y-5" onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
      <div>
        <label htmlFor={inputId} className="button button-plain w-full has-focus-visible:outline-3">
          <Camera aria-hidden size={20} />
          {read.isPending ? `Membaca slip ${progress ?? 0}%` : 'Isi dari foto slip'}
          <input id={inputId} type="file" className="sr-only" accept="image/*" disabled={read.isPending} onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) read.mutate(file)
          }} />
        </label>
        <p className="mt-1.5 text-sm text-soft">Foto dibaca di perangkatmu dan tidak diunggah. Kamu juga bisa mengisi sendiri.</p>
      </div>
      {preview && <img src={preview} alt="Foto slip yang dipilih" className="max-h-72 w-full rounded-md bg-page object-contain" />}
      {read.isSuccess && (
        <Notice>{read.data.overtime_paid === null ? 'Angka lembur tidak terbaca. Isi sendiri dari foto di atas.' : 'Cocokkan angka di bawah dengan fotonya sebelum menyimpan.'}</Notice>
      )}
      {read.isError && <Notice tone="error">Foto tidak bisa dibaca. Pakai foto yang lebih terang, atau isi sendiri.</Notice>}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Dari">{(control) => <input {...control} type="date" required value={period.from} onChange={(event) => setPeriod({ ...period, from: event.target.value })} />}</Field>
        <Field label="Sampai">{(control) => <input {...control} type="date" required min={period.from} value={period.to} onChange={(event) => setPeriod({ ...period, to: event.target.value })} />}</Field>
      </div>
      <Field label="Lembur yang dibayar" hint="Isi 0 kalau tidak ada lembur di slip.">
        {(control) => <MoneyInput {...control} required value={overtimePaid} onChange={setOvertimePaid} />}
      </Field>
      <Field label="Gaji bersih (boleh kosong)">
        {(control) => <MoneyInput {...control} value={netPaid} onChange={setNetPaid} />}
      </Field>
      {save.isError && <Notice tone="error">{messageOf(save.error)}</Notice>}
      <button className="button button-primary w-full" disabled={save.isPending || read.isPending}>Bandingkan dan simpan</button>
    </form>
  )
}
