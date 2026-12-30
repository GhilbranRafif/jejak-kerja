import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Logo } from '../components/Shell'
import { Notice } from '../components/ui'
import { emptyJob, emptyWage, JobFields, TimezoneField, WageFields } from '../components/WorkForms'
import { api, ApiError, messageOf } from '../lib/api'
import { TIMEZONES } from '../lib/format'
import { useSignOut } from '../lib/session'

const deviceTimezone = () => {
  const device = Intl.DateTimeFormat().resolvedOptions().timeZone
  return TIMEZONES.find((zone) => zone.value === device)?.value ?? 'Asia/Jakarta'
}

export function NewWorkplace({ name }: { name: string }) {
  const client = useQueryClient()
  const signOut = useSignOut()
  const [job, setJob] = useState(emptyJob)
  const [wage, setWage] = useState(emptyWage)
  const [timezone, setTimezone] = useState(deviceTimezone)
  const save = useMutation({
    mutationFn: () => api('POST', '/api/employments', { ...job, ...wage, timezone }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['me'] }),
  })
  const errors = save.error instanceof ApiError ? save.error.fields : {}

  return (
    <main className="mx-auto max-w-xl px-4 py-6 sm:py-10">
      <div className="flex items-center justify-between">
        <Logo />
        <button type="button" className="link min-h-12" onClick={() => signOut.mutate()}>Keluar</button>
      </div>
      <h1 className="mt-6 text-3xl font-bold">Halo {name}, isi data pekerjaanmu</h1>
      <p className="mt-2 text-soft">Data ini dipakai untuk menghitung upah lembur per jam. Hanya kamu yang bisa melihatnya, dan bisa diubah nanti.</p>

      <form className="mt-7 space-y-9" onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
        <section className="space-y-5">
          <h2 className="text-xl font-bold">Pekerjaan</h2>
          <JobFields value={job} onChange={setJob} errors={errors} />
          <TimezoneField value={timezone} onChange={setTimezone} />
        </section>
        <section className="space-y-5">
          <h2 className="text-xl font-bold">Upah</h2>
          <WageFields value={wage} onChange={setWage} errors={errors} />
        </section>
        {save.isError && <Notice tone="error">{messageOf(save.error)}</Notice>}
        <button className="button button-primary w-full" disabled={save.isPending}>Simpan dan buka kartu kerja</button>
      </form>
    </main>
  )
}
