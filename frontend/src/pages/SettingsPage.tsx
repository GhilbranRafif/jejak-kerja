import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Dialog, Field, Notice, PageTitle } from '../components/ui'
import { JobFields, WageFields, type JobValues, type WageValues } from '../components/WorkForms'
import { api, ApiError, download, messageOf } from '../lib/api'
import { db } from '../lib/db'
import { todayIn, rupiah, shortDate } from '../lib/format'
import { useSignOut, useWorkplace } from '../lib/session'
import type { Employment, Integrity } from '../lib/types'

const errorsOf = (error: unknown) => (error instanceof ApiError ? error.fields : {})

export default function SettingsPage() {
  const { employment } = useWorkplace()

  return (
    <>
      <PageTitle title="Pengaturan" />
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <JobSection employment={employment} />
        <div className="space-y-8">
          <WageSection employment={employment} />
          <IntegritySection employment={employment} />
          <AccountSection />
        </div>
      </div>
    </>
  )
}

function JobSection({ employment }: { employment: Employment }) {
  const client = useQueryClient()
  const [job, setJob] = useState<JobValues>(() => ({
    company_name: employment.company_name,
    position: employment.position,
    start_date: employment.start_date,
    days_per_week: employment.days_per_week,
    rest_day: employment.rest_day,
    shortest_day: employment.shortest_day,
    default_break_minutes: employment.default_break_minutes,
    overtime_threshold_minutes: employment.overtime_threshold_minutes,
  }))
  const save = useMutation({
    mutationFn: () => api('PUT', `/api/employments/${employment.id}`, job),
    onSuccess: () => client.invalidateQueries(),
  })

  return (
    <form className="panel space-y-5" onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
      <h2 className="text-xl font-bold">Pekerjaan</h2>
      <JobFields value={job} onChange={(value) => { setJob(value); save.reset() }} errors={errorsOf(save.error)} />
      {save.isError && <Notice tone="error">{messageOf(save.error)}</Notice>}
      {save.isSuccess && <Notice tone="good">Perubahan tersimpan. Hitungan lembur sudah menyesuaikan.</Notice>}
      <button className="button button-primary" disabled={save.isPending}>Simpan perubahan</button>
    </form>
  )
}

function WageSection({ employment }: { employment: Employment }) {
  const client = useQueryClient()
  const latest = employment.wage_periods.reduce((a, b) => (b.effective_from > a.effective_from ? b : a))
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(() => `${todayIn(employment.timezone).slice(0, 7)}-01`)
  const [wage, setWage] = useState<WageValues>(latest)
  const save = useMutation({
    mutationFn: () => api('POST', `/api/employments/${employment.id}/wages`, {
      effective_from: date, type: wage.type, base_wage: wage.base_wage, fixed_allowance: wage.fixed_allowance, variable_allowance: wage.variable_allowance,
    }),
    onSuccess: () => {
      setOpen(false)
      return client.invalidateQueries()
    },
  })

  return (
    <section className="panel">
      <h2 className="text-xl font-bold">Upah</h2>
      <ul className="mt-2 divide-y divide-line/40">
        {employment.wage_periods.toSorted((a, b) => b.effective_from.localeCompare(a.effective_from)).map((period) => (
          <li key={period.id} className="flex flex-wrap justify-between gap-x-4 py-2.5">
            <span>Sejak {shortDate(period.effective_from)}</span>
            <span className="font-semibold">{rupiah(period.base_wage + period.fixed_allowance + period.variable_allowance)} {period.type === 'monthly' ? 'sebulan' : 'sehari'}</span>
          </li>
        ))}
      </ul>
      {open ? (
        <form className="mt-4 space-y-5" onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
          <Field label="Berlaku mulai" hint="Lembur sebelum tanggal ini tetap memakai upah lama." error={errorsOf(save.error).effective_from}>
            {(control) => <input {...control} type="date" required value={date} onChange={(event) => setDate(event.target.value)} />}
          </Field>
          <WageFields value={wage} onChange={setWage} errors={errorsOf(save.error)} />
          {save.isError && <Notice tone="error">{messageOf(save.error)}</Notice>}
          <div className="flex gap-3">
            <button className="button button-primary" disabled={save.isPending}>Simpan upah</button>
            <button type="button" className="button button-plain" onClick={() => setOpen(false)}>Kembali</button>
          </div>
        </form>
      ) : <button type="button" className="button button-plain mt-3" onClick={() => setOpen(true)}>Catat perubahan upah</button>}
    </section>
  )
}

function IntegritySection({ employment }: { employment: Employment }) {
  const check = useQuery({
    queryKey: ['integrity', employment.id],
    queryFn: () => api<Integrity>('GET', `/api/employments/${employment.id}/integrity`),
    enabled: false,
  })

  return (
    <section className="panel">
      <h2 className="text-xl font-bold">Keutuhan catatan</h2>
      <p className="mt-1">Setiap catatan terkunci ke catatan sebelumnya. Kalau ada yang diubah diam-diam di database, pemeriksaan ini menemukannya.</p>
      {check.data && (
        <div className="mt-3">
          {check.data.valid
            ? <Notice tone="good">{check.data.events} catatan diperiksa, semuanya utuh.</Notice>
            : <Notice tone="error">{check.data.problem}</Notice>}
        </div>
      )}
      {check.error && <div className="mt-3"><Notice tone="error">{messageOf(check.error)}</Notice></div>}
      <button type="button" className="button button-plain mt-3" disabled={check.isFetching} onClick={() => check.refetch()}>Periksa sekarang</button>
    </section>
  )
}

function AccountSection() {
  const { user, queue } = useWorkplace()
  const navigate = useNavigate()
  const signOut = useSignOut()
  const [deleting, setDeleting] = useState(false)
  const exportData = useMutation({ mutationFn: () => download('/api/me/export', 'jejak-kerja.json') })
  const failure = exportData.error ?? signOut.error

  const leave = () => {
    if (queue.length > 0 && !confirm(`Ada ${queue.length} catatan yang belum terkirim. Catatan itu tetap di perangkat ini dan dikirim saat kamu masuk lagi. Tetap keluar?`)) return
    signOut.mutate(undefined, { onSuccess: () => navigate('/') })
  }

  return (
    <section className="panel">
      <h2 className="text-xl font-bold">Akun</h2>
      <p className="mt-1">{user.name}{!user.is_demo && `, ${user.email}`}</p>
      {failure && <div className="mt-3"><Notice tone="error">{messageOf(failure)}</Notice></div>}
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" className="button button-plain" disabled={exportData.isPending} onClick={() => exportData.mutate()}>Unduh semua data</button>
        <button type="button" className="button button-plain" disabled={signOut.isPending} onClick={leave}>Keluar</button>
        <button type="button" className="button text-red underline underline-offset-3" onClick={() => setDeleting(true)}>Hapus akun</button>
      </div>
      {deleting && <DeleteDialog onClose={() => setDeleting(false)} />}
    </section>
  )
}

function DeleteDialog({ onClose }: { onClose: () => void }) {
  const { user } = useWorkplace()
  const client = useQueryClient()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const remove = useMutation({
    mutationFn: async () => {
      await api('DELETE', '/api/me', { password })
      await Promise.all([db.cache.clear(), db.queue.where('user_id').equals(user.id).delete()])
    },
    onSuccess: async () => {
      await navigate('/')
      client.clear()
    },
  })

  return (
    <Dialog title="Hapus akun dan semua datanya?" onClose={onClose}>
      <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); remove.mutate() }}>
        <p>Jam kerja, bukti, slip, dan laporanmu dihapus permanen. Laporan yang sudah kamu bagikan juga tidak bisa diperiksa lagi. Unduh datamu dulu kalau masih perlu.</p>
        {!user.is_demo && (
          <Field label="Kata sandi" error={errorsOf(remove.error).password}>
            {(control) => <input {...control} type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />}
          </Field>
        )}
        {remove.isError && !errorsOf(remove.error).password && <Notice tone="error">{messageOf(remove.error)}</Notice>}
        <div className="flex flex-wrap gap-3">
          <button type="button" autoFocus className="button button-plain" onClick={onClose}>Simpan akunku</button>
          <button className="button button-danger" disabled={remove.isPending}>Hapus permanen</button>
        </div>
      </form>
    </Dialog>
  )
}
