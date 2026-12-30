import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { Shell } from './components/Shell'
import { Loading, Notice } from './components/ui'
import { messageOf } from './lib/api'
import { useUser, WorkplaceProvider } from './lib/session'
import { ForgotPassword, ResetPassword, SignIn, SignUp } from './pages/Auth'
import { CardPage } from './pages/CardPage'
import { Landing } from './pages/Landing'
import { NewWorkplace } from './pages/NewWorkplace'

const PayslipPage = lazy(() => import('./pages/PayslipPage'))
const HolidayAllowancePage = lazy(() => import('./pages/HolidayAllowancePage'))
const ReportPage = lazy(() => import('./pages/ReportPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const VerifyPage = lazy(() => import('./pages/VerifyPage'))

const TITLES: Record<string, string> = {
  '/': 'JejakKerja: catat jam kerja, hitung upah lembur',
  '/masuk': 'Masuk',
  '/daftar': 'Buat akun',
  '/lupa-sandi': 'Lupa kata sandi',
  '/ganti-sandi': 'Ganti kata sandi',
  '/kartu': 'Kartu kerja',
  '/slip': 'Slip gaji',
  '/thr': 'THR',
  '/laporan': 'Laporan',
  '/pengaturan': 'Pengaturan',
}

export function App() {
  const { pathname } = useLocation()

  useEffect(() => {
    const title = TITLES[pathname] ?? (pathname.startsWith('/verifikasi') ? 'Periksa laporan' : 'Halaman tidak ditemukan')
    document.title = title.startsWith('JejakKerja') ? title : `${title} | JejakKerja`
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/masuk" element={<SignIn />} />
        <Route path="/daftar" element={<SignUp />} />
        <Route path="/lupa-sandi" element={<ForgotPassword />} />
        <Route path="/ganti-sandi" element={<ResetPassword />} />
        <Route path="/verifikasi" element={<VerifyPage />} />
        <Route path="/verifikasi/:code" element={<VerifyPage />} />
        <Route element={<Workplace />}>
          <Route path="/kartu" element={<CardPage />} />
          <Route path="/slip" element={<PayslipPage />} />
          <Route path="/thr" element={<HolidayAllowancePage />} />
          <Route path="/laporan" element={<ReportPage />} />
          <Route path="/pengaturan" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}

/** Menjaga halaman aplikasi: harus masuk dan sudah mengisi data pekerjaan. */
function Workplace() {
  const { data: user, error, isPending } = useUser()
  if (isPending) return <Loading />
  if (error) return <main className="mx-auto max-w-xl p-5"><Notice tone="error">{messageOf(error)}</Notice></main>
  if (!user) return <Navigate to="/masuk" replace />
  const employment = user.employments[0]
  if (!employment) return <NewWorkplace name={user.name} />

  return (
    <WorkplaceProvider user={user} employment={employment}>
      <Shell>
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </Shell>
    </WorkplaceProvider>
  )
}

function NotFound() {
  return (
    <main className="mx-auto max-w-xl p-6 pt-20">
      <h1 className="text-3xl font-bold">Halaman ini tidak ada</h1>
      <p className="mt-2 text-soft">Alamatnya mungkin salah ketik atau sudah dipindah.</p>
      <a href="/" className="button button-primary mt-6">Buka halaman depan</a>
    </main>
  )
}
