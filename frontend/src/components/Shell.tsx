import { CalendarDays, FileText, Gift, ReceiptText, Settings } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { useWorkplace } from '../lib/session'

const LINKS = [
  { to: '/kartu', label: 'Kartu', icon: CalendarDays },
  { to: '/slip', label: 'Slip gaji', icon: ReceiptText },
  { to: '/thr', label: 'THR', icon: Gift },
  { to: '/laporan', label: 'Laporan', icon: FileText },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings },
]

export function Logo() {
  return (
    <span className="flex items-center gap-2 text-lg font-extrabold" style={{ fontStretch: '112%' }}>
      <img src="/favicon.svg" alt="" width={28} height={28} />
      JejakKerja
    </span>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const { user, employment } = useWorkplace()

  return (
    <>
      <a href="#isi" className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:fixed">Lewati ke isi</a>
      {user.is_demo && (
        <p className="bg-ink px-4 py-2 text-center text-sm text-white">
          Kamu memakai akun contoh. Isinya fiktif dan dihapus otomatis setelah 24 jam.{' '}
          <Link to="/daftar" className="font-semibold underline underline-offset-2">Buat akun sendiri</Link>
        </p>
      )}
      <header className="on-violet bg-violet text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
          <Link to="/kartu" className="py-1.5"><Logo /></Link>
          <nav aria-label="Menu utama" className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:bg-violet max-md:pb-[env(safe-area-inset-bottom)]">
            <ul className="flex md:gap-1">
              {LINKS.map(({ to, label, icon: Icon }) => (
                <li key={to} className="max-md:flex-1">
                  <NavLink to={to} className={({ isActive }) =>
                    `flex min-h-12 items-center justify-center gap-1.5 rounded-md px-3 max-md:min-h-15 max-md:flex-col max-md:gap-0.5 max-md:rounded-none max-md:px-0.5 max-md:text-xs ${isActive ? 'bg-white/18 font-bold' : 'hover:bg-white/10'}`}>
                    <Icon aria-hidden size={20} className="md:hidden" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <span className="truncate text-sm max-lg:hidden">{employment.company_name}</span>
        </div>
      </header>
      <main id="isi" className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 md:pb-16">{children}</main>
    </>
  )
}
