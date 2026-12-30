import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Field, Loading, Notice, PageTitle } from '../components/ui'
import { api, cachedGet, download, messageOf } from '../lib/api'
import { todayIn, dateTime, monthRange, rupiah, shiftMonth, shortDate } from '../lib/format'
import { useWorkplace } from '../lib/session'
import type { Report } from '../lib/types'

export default function ReportPage() {
  const { employment, queue } = useWorkplace()
  const client = useQueryClient()
  const path = `/api/employments/${employment.id}/reports`
  const [period, setPeriod] = useState(() => monthRange(shiftMonth(todayIn(employment.timezone).slice(0, 7), -1)))
  const { data, error, isPending } = useQuery({ queryKey: ['reports', employment.id], queryFn: () => cachedGet<Report[]>(path) })
  const save = (report: Report) => download(`${path}/${report.id}/download`, `laporan-jam-kerja-${report.period_start}-${report.period_end}.pdf`)
  const create = useMutation({
    mutationFn: async () => {
      const report = await api<Report>('POST', path, period)
      await client.invalidateQueries({ queryKey: ['reports'] })
      await save(report)
    },
  })
  const redownload = useMutation({ mutationFn: save })
  const failure = create.error ?? redownload.error

  return (
    <>
      <PageTitle title="Laporan">PDF berisi jam kerja, hitungan lembur, dan daftar koreksi. Bisa dibawa ke HRD, serikat pekerja, atau mediator dinas ketenagakerjaan.</PageTitle>
      <div className="grid items-start gap-8 lg:grid-cols-[22rem_1fr]">
        <form className="panel space-y-5" onSubmit={(event) => { event.preventDefault(); create.mutate() }}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Dari">{(control) => <input {...control} type="date" required value={period.from} onChange={(event) => setPeriod({ ...period, from: event.target.value })} />}</Field>
            <Field label="Sampai">{(control) => <input {...control} type="date" required min={period.from} value={period.to} onChange={(event) => setPeriod({ ...period, to: event.target.value })} />}</Field>
          </div>
          {queue.length > 0 && <Notice>Ada {queue.length} catatan yang belum terkirim, jadi belum ikut masuk laporan.</Notice>}
          {failure && <Notice tone="error">{messageOf(failure)}</Notice>}
          <button className="button button-primary w-full" disabled={create.isPending}>{create.isPending ? 'Membuat laporan...' : 'Buat dan unduh laporan'}</button>
        </form>

        <section aria-labelledby="judul-laporan">
          <h2 id="judul-laporan" className="mb-3 text-xl font-bold">Laporan yang pernah dibuat</h2>
          {isPending && <Loading />}
          {error && !data && <Notice tone="error">{messageOf(error)}</Notice>}
          {data?.length === 0 && <p className="text-soft">Belum ada. Pilih rentang tanggal, lalu buat laporan pertamamu.</p>}
          <ul className="space-y-4">
            {data?.map((report) => (
              <li key={report.id} className="panel">
                <h3 className="text-lg font-bold">{shortDate(report.period_start)} sampai {shortDate(report.period_end)}</h3>
                <p>Upah lembur {rupiah(report.total_overtime_amount)}</p>
                <p className="text-soft">Dibuat {dateTime(report.issued_at, employment.timezone)}, kode {report.public_code}</p>
                <p className="mt-1 flex flex-wrap gap-x-5">
                  <button type="button" className="link min-h-11" disabled={redownload.isPending} onClick={() => redownload.mutate(report)}>Unduh PDF</button>
                  <Link className="link min-h-11 content-center" to={`/verifikasi/${report.public_code}`}>Periksa keaslian</Link>
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
