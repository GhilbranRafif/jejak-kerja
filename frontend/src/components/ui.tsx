import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { thousands } from '../lib/format'

interface FieldProps {
  label: string
  hint?: ReactNode
  error?: string
  children: (control: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true; className: string }) => ReactNode
}

export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId()
  const notes = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')

  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">{label}</label>
      {children({ id, 'aria-describedby': notes || undefined, 'aria-invalid': error ? true : undefined, className: 'control' })}
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-soft">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-red">{error}</p>}
    </div>
  )
}

type MoneyProps = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & { value: number | null; onChange: (value: number | null) => void }

/** Kolom rupiah: menampilkan titik ribuan, menyimpan angka bulat. */
export function MoneyInput({ value, onChange, ...props }: MoneyProps) {
  return (
    <div className="relative">
      <span aria-hidden className="absolute inset-y-0 left-3 flex items-center text-soft">Rp</span>
      <input
        {...props}
        inputMode="numeric"
        autoComplete="off"
        style={{ paddingLeft: '2.5rem' }}
        value={value === null ? '' : thousands(value)}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, '').slice(0, 10)
          onChange(digits === '' ? null : Number(digits))
        }}
      />
    </div>
  )
}

interface ChoiceProps<T extends string | number> {
  legend: string
  name: string
  value: T
  options: { value: T; label: string; note?: string }[]
  onChange: (value: T) => void
}

export function Choice<T extends string | number>({ legend, name, value, options, onChange }: ChoiceProps<T>) {
  return (
    <fieldset>
      <legend className="mb-1 font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="flex min-h-12 grow cursor-pointer items-center gap-2.5 rounded-md border-[1.5px] border-line bg-white px-3 py-2 has-checked:border-violet has-checked:bg-violet/5 has-focus-visible:outline-3 has-focus-visible:outline-violet">
            <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} className="size-4.5 shrink-0 outline-none" />
            <span>
              {option.label}
              {option.note && <span className="block text-sm text-soft">{option.note}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error' | 'good'; children: ReactNode }) {
  const style = { info: 'border-violet bg-violet/6', error: 'border-red bg-red/6', good: 'border-[#2f6b3a] bg-[#2f6b3a]/8' }[tone]
  return <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-md border-[1.5px] px-3.5 py-2.5 ${style}`}>{children}</div>
}

interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
}

/** Dialog bawaan browser: fokus, Esc, dan tombol kembali ditangani browser. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog ref={ref} aria-labelledby={titleId} onClose={(event) => event.target === ref.current && onClose()}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-xl bg-page p-0 text-ink sm:m-auto sm:max-w-xl sm:rounded-xl">
      <div className="sticky top-0 z-10 flex items-start justify-between gap-3 bg-page px-5 pt-4 pb-3">
        <h1 id={titleId} className="pt-2 text-xl font-bold">{title}</h1>
        <button type="button" onClick={() => ref.current?.close()} aria-label="Tutup" className="-mr-2 grid size-12 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-ink/8">
          <X aria-hidden size={22} />
        </button>
      </div>
      <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
    </dialog>
  )
}

export function Loading({ label = 'Memuat' }: { label?: string }) {
  return <p role="status" className="py-10 text-center text-soft">{label}...</p>
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-5">
      <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
      {children && <p className="mt-1.5 max-w-[60ch] text-soft">{children}</p>}
    </header>
  )
}
