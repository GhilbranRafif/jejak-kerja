import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { Logo } from '../components/Shell'
import { Field, Notice } from '../components/ui'
import { api, ApiError, messageOf } from '../lib/api'
import { useUser } from '../lib/session'
import type { User } from '../lib/types'

const PASSWORD_HINT = 'Minimal 8 karakter.'

function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 sm:py-12">
      <Link to="/" className="inline-block py-2"><Logo /></Link>
      <h1 className="mt-6 mb-5 text-3xl font-bold">{title}</h1>
      {children}
    </main>
  )
}

const valuesOf = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault()
  return Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
}

const fieldErrors = (error: unknown) => (error instanceof ApiError ? error.fields : {})

function PasswordField({ isNew = false, error }: { isNew?: boolean; error?: string }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Field label="Kata sandi" hint={isNew ? PASSWORD_HINT : undefined} error={error}>
        {(control) => (
          <input {...control} name="password" type={visible ? 'text' : 'password'} required minLength={isNew ? 8 : undefined}
            autoComplete={isNew ? 'new-password' : 'current-password'} style={{ paddingRight: '7rem' }} />
        )}
      </Field>
      <button type="button" className="link absolute top-7 right-1 h-12 px-3" aria-pressed={visible} onClick={() => setVisible(!visible)}>
        {visible ? 'Sembunyikan' : 'Tampilkan'}
      </button>
    </div>
  )
}

function EmailField({ error, defaultValue }: { error?: string; defaultValue?: string }) {
  return (
    <Field label="Email" error={error}>
      {(control) => <input {...control} name="email" type="email" required autoComplete="username" autoCapitalize="none" spellCheck={false} defaultValue={defaultValue} />}
    </Field>
  )
}

/** Menyimpan akun yang baru masuk lalu membuka kartu kerja. */
function useEnter(path: string) {
  const client = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: (values: Record<string, string>) => api<User>('POST', path, values),
    onSuccess: (user) => {
      client.clear()
      client.setQueryData(['me'], user)
      void navigate('/kartu')
    },
  })
}

export function SignIn() {
  const { data: user } = useUser()
  const [params] = useSearchParams()
  const enter = useEnter('/api/login')
  if (user) return <Navigate to="/kartu" replace />

  return (
    <AuthPage title="Masuk">
      {params.has('sandi-baru') && <div className="mb-5"><Notice tone="good">Kata sandi sudah diganti. Silakan masuk.</Notice></div>}
      <form className="space-y-5" onSubmit={(event) => enter.mutate(valuesOf(event))}>
        {enter.isError && <Notice tone="error">{messageOf(enter.error)}</Notice>}
        <EmailField />
        <PasswordField />
        <button className="button button-primary w-full" disabled={enter.isPending}>Masuk</button>
      </form>
      <p className="mt-5 flex flex-wrap justify-between gap-3">
        <Link className="link" to="/lupa-sandi">Lupa kata sandi</Link>
        <Link className="link" to="/daftar">Buat akun baru</Link>
      </p>
    </AuthPage>
  )
}

export function SignUp() {
  const enter = useEnter('/api/register')
  const errors = fieldErrors(enter.error)

  return (
    <AuthPage title="Buat akun">
      <form className="space-y-5" onSubmit={(event) => enter.mutate(valuesOf(event))}>
        {enter.isError && Object.keys(errors).length === 0 && <Notice tone="error">{messageOf(enter.error)}</Notice>}
        <Field label="Nama" hint="Nama ini tercetak di laporanmu." error={errors.name}>
          {(control) => <input {...control} name="name" required maxLength={100} autoComplete="name" />}
        </Field>
        <EmailField error={errors.email} />
        <PasswordField isNew error={errors.password} />
        <button className="button button-primary w-full" disabled={enter.isPending}>Buat akun</button>
      </form>
      <p className="mt-5">Sudah punya akun? <Link className="link" to="/masuk">Masuk</Link></p>
    </AuthPage>
  )
}

export function ForgotPassword() {
  const request = useMutation({ mutationFn: (values: Record<string, string>) => api('POST', '/api/forgot-password', values) })

  return (
    <AuthPage title="Lupa kata sandi">
      {request.isSuccess ? (
        <Notice tone="good">Kalau email itu terdaftar, tautan untuk mengganti kata sandi sudah dikirim. Periksa juga folder spam.</Notice>
      ) : (
        <form className="space-y-5" onSubmit={(event) => request.mutate(valuesOf(event))}>
          {request.isError && <Notice tone="error">{messageOf(request.error)}</Notice>}
          <EmailField />
          <button className="button button-primary w-full" disabled={request.isPending}>Kirim tautan</button>
        </form>
      )}
      <p className="mt-5"><Link className="link" to="/masuk">Kembali ke halaman masuk</Link></p>
    </AuthPage>
  )
}

export function ResetPassword() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const reset = useMutation({
    mutationFn: (values: Record<string, string>) => api('POST', '/api/reset-password', { ...values, token: params.get('token') }),
    onSuccess: () => navigate('/masuk?sandi-baru'),
  })

  return (
    <AuthPage title="Ganti kata sandi">
      <form className="space-y-5" onSubmit={(event) => reset.mutate(valuesOf(event))}>
        {reset.isError && <Notice tone="error">{messageOf(reset.error)}</Notice>}
        <EmailField defaultValue={params.get('email') ?? ''} />
        <PasswordField isNew />
        <button className="button button-primary w-full" disabled={reset.isPending}>Simpan kata sandi baru</button>
      </form>
    </AuthPage>
  )
}
