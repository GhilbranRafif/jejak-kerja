import { DAY_NAMES, todayIn, TIMEZONES } from '../lib/format'
import type { Employment, Timezone, WagePeriod } from '../lib/types'
import { Choice, Field, MoneyInput } from './ui'

type Errors = Record<string, string>

export type WageValues = Pick<WagePeriod, 'type' | 'fixed_allowance' | 'variable_allowance'> & { base_wage: number | null }
export type JobValues = Pick<Employment, 'company_name' | 'position' | 'start_date' | 'days_per_week' | 'rest_day' | 'shortest_day' | 'default_break_minutes' | 'overtime_threshold_minutes'>

const today = () => todayIn('Asia/Jakarta')

export const emptyWage: WageValues = { type: 'monthly', base_wage: null, fixed_allowance: 0, variable_allowance: 0 }
export const emptyJob = (): JobValues => ({
  company_name: '', position: '', start_date: today(), days_per_week: 5, rest_day: 7, shortest_day: null, default_break_minutes: 60, overtime_threshold_minutes: 15,
})

interface FormProps<T> {
  value: T
  onChange: (value: T) => void
  errors: Errors
}

export function JobFields({ value, onChange, errors }: FormProps<JobValues>) {
  const set = (changes: Partial<JobValues>) => onChange({ ...value, ...changes })

  return (
    <>
      <Field label="Nama perusahaan" error={errors.company_name}>
        {(control) => <input {...control} required maxLength={150} autoComplete="organization" value={value.company_name} onChange={(event) => set({ company_name: event.target.value })} />}
      </Field>
      <Field label="Jabatan (boleh kosong)" error={errors.position}>
        {(control) => <input {...control} maxLength={100} autoComplete="organization-title" value={value.position ?? ''} onChange={(event) => set({ position: event.target.value })} />}
      </Field>
      <Field label="Mulai bekerja" hint="Dipakai untuk menghitung masa kerja dan THR." error={errors.start_date}>
        {(control) => <input {...control} type="date" required max={today()} value={value.start_date} onChange={(event) => set({ start_date: event.target.value })} />}
      </Field>
      <Choice legend="Hari kerja dalam seminggu" name="days" value={value.days_per_week}
        onChange={(days) => set({ days_per_week: days, shortest_day: days === 6 ? (value.rest_day === 6 ? 5 : 6) : null })}
        options={[{ value: 5, label: '5 hari', note: '8 jam sehari' }, { value: 6, label: '6 hari', note: '7 jam sehari, satu hari 5 jam' }]} />
      <Field label="Hari istirahat mingguan" error={errors.rest_day}>
        {(control) => (
          <select {...control} value={value.rest_day} onChange={(event) => {
            const rest = Number(event.target.value)
            set({ rest_day: rest, shortest_day: value.shortest_day === rest ? (rest % 7) + 1 : value.shortest_day })
          }}>
            {DAY_NAMES.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
          </select>
        )}
      </Field>
      {value.days_per_week === 6 && (
        <Field label="Hari kerja terpendek" hint="Hari dengan jam kerja 5 jam, biasanya Sabtu." error={errors.shortest_day}>
          {(control) => (
            <select {...control} value={value.shortest_day ?? 6} onChange={(event) => set({ shortest_day: Number(event.target.value) })}>
              {DAY_NAMES.map((name, index) => index + 1 !== value.rest_day && <option key={name} value={index + 1}>{name}</option>)}
            </select>
          )}
        </Field>
      )}
      <Field label="Istirahat per hari (menit)" hint="Tidak dihitung sebagai jam kerja." error={errors.default_break_minutes}>
        {(control) => <input {...control} type="number" inputMode="numeric" min={0} max={240} required value={value.default_break_minutes} onChange={(event) => set({ default_break_minutes: event.target.valueAsNumber || 0 })} />}
      </Field>
      <Field label="Abaikan kelebihan di bawah (menit)" hint="Supaya datang sedikit lebih awal tidak terhitung lembur. Isi 0 untuk menghitung semuanya." error={errors.overtime_threshold_minutes}>
        {(control) => <input {...control} type="number" inputMode="numeric" min={0} max={60} required value={value.overtime_threshold_minutes} onChange={(event) => set({ overtime_threshold_minutes: event.target.valueAsNumber || 0 })} />}
      </Field>
    </>
  )
}

export function WageFields({ value, onChange, errors }: FormProps<WageValues>) {
  const set = (changes: Partial<WageValues>) => onChange({ ...value, ...changes })

  return (
    <>
      <Choice legend="Cara dibayar" name="wage-type" value={value.type} onChange={(type) => set({ type })}
        options={[{ value: 'monthly', label: 'Bulanan' }, { value: 'daily', label: 'Harian' }]} />
      <Field label={value.type === 'monthly' ? 'Gaji pokok sebulan' : 'Upah sehari'} error={errors.base_wage}>
        {(control) => <MoneyInput {...control} required value={value.base_wage} onChange={(base_wage) => set({ base_wage })} />}
      </Field>
      {value.type === 'monthly' && (
        <>
          <Field label="Tunjangan tetap" hint="Dibayar sama setiap bulan, misalnya tunjangan jabatan." error={errors.fixed_allowance}>
            {(control) => <MoneyInput {...control} value={value.fixed_allowance} onChange={(amount) => set({ fixed_allowance: amount ?? 0 })} />}
          </Field>
          <Field label="Tunjangan tidak tetap" hint="Bergantung kehadiran, misalnya uang makan dan transportasi." error={errors.variable_allowance}>
            {(control) => <MoneyInput {...control} value={value.variable_allowance} onChange={(amount) => set({ variable_allowance: amount ?? 0 })} />}
          </Field>
        </>
      )}
    </>
  )
}

export function TimezoneField({ value, onChange }: { value: Timezone; onChange: (value: Timezone) => void }) {
  return <Choice legend="Zona waktu tempat kerja" name="timezone" value={value} onChange={onChange} options={TIMEZONES} />
}
