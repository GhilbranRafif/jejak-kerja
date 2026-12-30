export type DayType = 'workday' | 'rest_day' | 'public_holiday'
export type EvidenceKind = 'order' | 'attendance' | 'other'

export interface WagePeriod {
  id: number
  effective_from: string
  type: 'monthly' | 'daily'
  base_wage: number
  fixed_allowance: number
  variable_allowance: number
}

export interface Attachment {
  id: string
  shift_id: string
  kind: EvidenceKind
  original_name: string
  mime: string
  size: number
  sha256: string
}

export interface Shift {
  id: string
  work_date: string
  start_at: string
  end_at: string | null
  break_minutes: number
  day_type: DayType | null
  note: string | null
  source: 'clock' | 'manual'
  is_corrected: boolean
  is_voided: boolean
  attachments?: Attachment[]
}

export interface Employment {
  id: number
  company_name: string
  position: string | null
  start_date: string
  end_date: string | null
  timezone: Timezone
  days_per_week: 5 | 6
  rest_day: number
  shortest_day: number | null
  default_break_minutes: number
  overtime_threshold_minutes: number
  wage_periods: WagePeriod[]
  open_shift: Shift | null
}

export type Timezone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura'

export interface User {
  id: number
  name: string
  email: string
  is_demo: boolean
  employments: Employment[]
}

export interface DaySummary {
  date: string
  day_type: DayType
  day_type_label: string
  worked_minutes: number
  overtime_minutes: number
  uncovered_minutes: number
  lines: { label: string; minutes: number; multiplier: number }[]
  amount: number
  monthly_basis: number
  hourly_wage: number
  basis_explanation: string
  basis_article: string
  basis_caution: string | null
  article: string
  warnings: string[]
  has_order_evidence: boolean
  order_article: string
  holiday_name: string | null
}

export interface Summary {
  from: string
  to: string
  days: DaySummary[]
  shifts: Shift[]
  holidays: Record<string, string>
  week_warnings: { week_start: string; overtime_minutes: number; message: string }[]
  totals: {
    worked_minutes: number
    overtime_minutes: number
    uncovered_minutes: number
    amount: number
    days_without_order: number
  }
}

export interface Payslip {
  id: number
  period_start: string
  period_end: string
  overtime_paid: number
  net_paid: number | null
  note: string | null
  expected_overtime: number
  overtime_minutes: number
  difference: number
}

export interface Report {
  id: number
  public_code: string
  period_start: string
  period_end: string
  total_overtime_amount: number
  file_sha256: string
  issued_at: string
}

export interface HolidayAllowance {
  eligible: boolean
  service_months: number
  amount: number
  pay_by: string
  late_fine: number
  explanation: string
  regulation: string
  monthly_wage: number
  is_estimate: boolean
}

export interface HistoryEvent {
  sequence: number
  shift_id: string
  type: string
  label: string
  reason: string | null
  device_at: string
  received_at: string
  late_minutes: number
  hash: string
}

export interface Integrity {
  valid: boolean
  events: number
  head: string
  problem: string | null
}

export type EventType = 'clocked_in' | 'clocked_out' | 'shift_added' | 'shift_corrected' | 'shift_voided'

export interface EventPayload {
  start_at?: string
  end_at?: string
  break_minutes?: number
  day_type?: DayType | null
  note?: string | null
}
