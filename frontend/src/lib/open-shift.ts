import type { QueuedEvent } from './db'
import type { Employment } from './types'

export interface OpenShift {
  id: string
  start_at: string
}

/** Sif yang sedang berjalan: keadaan server ditambah peristiwa yang belum terkirim. */
export function currentShift(employment: Employment, queue: QueuedEvent[]): OpenShift | null {
  let open: OpenShift | null = employment.open_shift

  for (const event of queue) {
    if (event.employment_id !== employment.id || event.error !== null) continue
    if (event.type === 'clocked_in') open = { id: event.shift_id, start_at: event.payload.start_at! }
    else if (event.shift_id === open?.id && (event.type === 'shift_voided' || event.payload.end_at)) open = null
  }

  return open
}
