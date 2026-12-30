import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { Logo } from '../components/Shell'
import { TimeCard, type CardProps } from '../components/TimeCard'
import { Notice } from '../components/ui'
import { api, messageOf } from '../lib/api'
import { toIso } from '../lib/format'
import { useUser } from '../lib/session'
import type { User } from '../lib/types'

const TZ = 'Asia/Jakarta'
const shift = (date: string, start: string, end: string): CardProps['shifts'][number] => ({
  id: date, work_date: date, start_at: toIso(date, start, TZ), end_at: toIso(date, end, TZ), source: 'clock', is_corrected: false,
})

/** Contoh nyata: upah Rp5.000.000, lima hari kerja. Angkanya sama dengan hasil hitungan server. */
const EXAMPLE: CardProps = {
  from: '2026-11-02',
  to: '2026-11-08',
  timezone: TZ,
  holidays: {},
  caption: 'Contoh kartu kerja satu minggu',
  stamped: '2026-11-06',
  shifts: [
    shift('2026-11-02', '07:56', '17:00'),
    shift('2026-11-03', '07:58', '17:58'),
    shift('2026-11-04', '07:51', '17:00'),
    shift('2026-11-05', '07:59', '19:29'),
    shift('2026-11-06', '07:54', '19:54'),
  ],
  days: [
    { date: '2026-11-03', overtime_minutes: 60, amount: 43_353 },
    { date: '2026-11-05', overtime_minutes: 150, amount: 130_058 },
    { date: '2026-11-06', overtime_minutes: 180, amount: 158_960 },
  ],
}

export function Landing() {
  const { data: user } = useUser()
  const client = useQueryClient()
  const navigate = useNavigate()
  const demo = useMutation({
    mutationFn: () => api<User>('POST', '/api/demo'),
    onSuccess: (account) => {
      client.setQueryData(['me'], account)
      void navigate('/kartu')
    },
  })

  return (
    <>
      <div className="on-violet bg-violet text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Logo />
          <Link to={user ? '/kartu' : '/masuk'} className="button border-[1.5px] border-white/60 hover:bg-white/10">
            {user ? 'Buka kartuku' : 'Masuk'}
          </Link>
        </header>

        <section className="mx-auto grid max-w-6xl items-end gap-10 px-4 pt-8 sm:px-6 lg:grid-cols-[5fr_6fr] lg:gap-14 lg:pt-16">
          <div className="lg:pb-20">
            <h1 className="text-4xl leading-[1.05] font-extrabold sm:text-5xl xl:text-[3.5rem]">Lemburmu ada catatannya, ada hitungannya.</h1>
            <p className="mt-5 max-w-[46ch] text-lg text-white/85">
              Catat jam masuk dan pulang dari HP. JejakKerja menghitung upah lemburmu sesuai aturan, lalu membandingkannya dengan slip gaji.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/daftar" className="button bg-white text-violet hover:bg-card">Buat akun gratis</Link>
              <button type="button" className="button border-[1.5px] border-white/60 hover:bg-white/10" onClick={() => demo.mutate()} disabled={demo.isPending}>
                {demo.isPending ? 'Menyiapkan contoh...' : 'Coba dengan data contoh'}
              </button>
            </div>
            {demo.isError && <div className="mt-4 text-ink"><Notice tone="error">{messageOf(demo.error)}</Notice></div>}
          </div>

          <figure className="rounded-t-lg bg-card px-3 pt-4 text-ink sm:px-5">
            <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="text-lg font-bold">Contoh: 2 sampai 8 November 2026</span>
              <span className="text-sm">Upah Rp5.000.000 sebulan</span>
            </figcaption>
            <TimeCard {...EXAMPLE} />
            <p className="flex items-baseline justify-between gap-4 border-t-2 border-ink py-3">
              <span className="font-semibold">Upah lembur minggu ini</span>
              <span className="stamp text-3xl text-red!">Rp332.371</span>
            </p>
          </figure>
        </section>
      </div>

      <main>
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <h2 className="max-w-[24ch] text-3xl font-bold sm:text-4xl">Tanpa catatan, kelebihan jam kerja susah dibicarakan</h2>
          <div className="mt-6 grid gap-x-14 gap-y-5 text-lg lg:grid-cols-2">
            <p>
              Satu dari empat orang yang bekerja di Indonesia bekerja lebih dari 49 jam seminggu.{' '}
              <a className="link" href="https://goodstats.id/article/25-penduduk-indonesia-punya-jam-kerja-berlebih-O2Ejk" rel="noreferrer">Data Agustus 2025</a>{' '}
              tidak menunjukkan berapa di antaranya yang lemburnya dibayar.
            </p>
            <p>
              Di Makassar, tuntutan upah lembur pernah ditolak pengadilan karena{' '}
              <a className="link" href="https://eprints.umm.ac.id/id/eprint/32100/" rel="noreferrer">buktinya kurang</a>.
              Mesin absen dan datanya biasanya dipegang perusahaan, jadi catatan sendiri perlu dimulai sejak hari pertama.
            </p>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-20 lg:py-24">
            <div>
              <h2 className="text-3xl font-bold">Yang kamu dapat</h2>
              <dl className="mt-6 divide-y divide-line/40">
                {[
                  ['Hitungan yang bisa ditelusuri', 'Setiap rupiah dijelaskan: jam ke berapa, pengalinya berapa, dan pasal yang dipakai.'],
                  ['Tetap jalan tanpa sinyal', 'Catatan disimpan di HP dulu, lalu dikirim saat tersambung lagi.'],
                  ['Perbandingan dengan slip gaji', 'Foto slip dibaca langsung di perangkatmu dan tidak diunggah.'],
                  ['Laporan PDF', 'Berisi rincian jam, hitungan, dan kode untuk memeriksa bahwa isinya tidak diubah.'],
                ].map(([title, text]) => (
                  <div key={title} className="py-4">
                    <dt className="text-lg font-semibold">{title}</dt>
                    <dd className="mt-0.5 text-soft">{text}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div>
              <h2 className="text-3xl font-bold">Yang perlu kamu tahu</h2>
              <div className="mt-6 space-y-4">
                <p>
                  Catatan ini kamu isi sendiri. Laporannya membantu membuka pembicaraan dengan HRD atau mediator, tetapi bukan putusan dan bukan pengganti nasihat hukum.
                </p>
                <p>
                  Lembur perlu perintah dari perusahaan dan persetujuanmu. Karena itu kamu bisa melampirkan foto surat tugas atau pesan atasan di setiap hari kerja.
                </p>
                <p>
                  Hitungannya mengikuti{' '}
                  <a className="link" href="https://peraturan.go.id/files3/pp-no-35-tahun-2021_asli.pdf" rel="noreferrer">PP 35 Tahun 2021</a>,{' '}
                  <a className="link" href="https://peraturan.go.id/files/bn375-2016.pdf" rel="noreferrer">Permenaker 6 Tahun 2016</a>, dan{' '}
                  <a className="link" href="https://peraturan.bpk.go.id/Details/359755/uu-no-27-tahun-2026-pelindungan-ketenagakerjaan" rel="noreferrer">UU 27 Tahun 2026</a>.
                </p>
              </div>
              <Link to="/verifikasi" className="button button-plain mt-7">Periksa keaslian laporan</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-4 py-8 text-sm text-soft sm:px-6">
        Proyek sumber terbuka. Datamu tidak dijual dan bisa kamu unduh atau hapus kapan saja.
      </footer>
    </>
  )
}
