import { useMutation, useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Logo } from '../components/Shell'
import { Field, Loading, Notice } from '../components/ui'
import { api, messageOf } from '../lib/api'
import { dateTime, shortDate } from '../lib/format'

interface Verification {
  code: string
  issued_at: string
  period_start: string
  period_end: string
  file_sha256: string
  event_count: number
}

async function sha256(file: File): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return new Uint8Array(digest).reduce((hex, byte) => hex + byte.toString(16).padStart(2, '0'), '')
}

export default function VerifyPage() {
  const { code } = useParams()
  const navigate = useNavigate()

  return (
    <main className="mx-auto max-w-xl px-4 py-6 sm:py-12">
      <Link to="/" className="inline-block py-2"><Logo /></Link>
      <h1 className="mt-6 text-3xl font-bold">Periksa keaslian laporan</h1>
      <p className="mt-2 text-soft">Kode ada di halaman pertama laporan. Halaman ini tidak menampilkan nama, perusahaan, atau upah.</p>
      <form key={code} className="mt-6 flex items-end gap-3" onSubmit={(event) => {
        event.preventDefault()
        const value = String(new FormData(event.currentTarget).get('code')).trim().toUpperCase()
        void navigate(`/verifikasi/${encodeURIComponent(value)}`)
      }}>
        <div className="grow">
          <Field label="Kode laporan">
            {(control) => <input {...control} name="code" required defaultValue={code} autoComplete="off" autoCapitalize="characters" spellCheck={false} />}
          </Field>
        </div>
        <button className="button button-primary">Periksa</button>
      </form>
      {code && <Result key={code} code={code} />}
    </main>
  )
}

function Result({ code }: { code: string }) {
  const inputId = useId()
  const { data, error, isPending } = useQuery({
    queryKey: ['verify', code],
    queryFn: () => api<Verification>('GET', `/api/verify/${encodeURIComponent(code)}`),
  })
  const compare = useMutation({ mutationFn: async (file: File) => ({ name: file.name, same: (await sha256(file)) === data!.file_sha256 }) })

  if (isPending) return <Loading label="Memeriksa" />
  if (error) return <div className="mt-6"><Notice tone="error">{messageOf(error)}</Notice></div>

  return (
    <div className="mt-6 space-y-6">
      <section className="panel">
        <h2 className="text-xl font-bold">Laporan ini terdaftar</h2>
        <p className="mt-2">Dibuat {dateTime(data.issued_at, 'Asia/Jakarta')} WIB untuk {shortDate(data.period_start)} sampai {shortDate(data.period_end)}, berdasarkan {data.event_count} catatan.</p>
      </section>
      <section className="panel">
        <h2 className="text-xl font-bold">Apakah berkasnya diubah?</h2>
        <p className="mt-2">Pilih PDF yang kamu terima. Berkas dibandingkan di perangkatmu dan tidak diunggah.</p>
        <label htmlFor={inputId} className="button button-plain mt-4 has-focus-visible:outline-3">
          Pilih PDF
          <input id={inputId} type="file" className="sr-only" accept="application/pdf" onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) compare.mutate(file)
          }} />
        </label>
        {compare.data && (
          <div className="mt-4">
            {compare.data.same
              ? <Notice tone="good">{compare.data.name} sama persis dengan laporan aslinya.</Notice>
              : <Notice tone="error">{compare.data.name} berbeda dari laporan aslinya. Isinya sudah berubah, atau ini berkas lain.</Notice>}
          </div>
        )}
      </section>
      <p className="text-sm text-soft">Pemeriksaan ini memastikan berkas tidak berubah sejak dibuat. Jam kerja di dalamnya dicatat sendiri oleh pekerja.</p>
    </div>
  )
}
