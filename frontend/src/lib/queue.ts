import { api, ApiError, OfflineError } from './api'
import { db, type QueuedEvent } from './db'

export type NewEvent = Pick<QueuedEvent, 'employment_id' | 'shift_id' | 'type' | 'payload'> & { reason?: string | null }

interface SyncResult {
  client_id: string
  accepted: boolean
  error: string | null
}

const BATCH_SIZE = 100

/** Menyimpan peristiwa di perangkat dulu, supaya tidak pernah hilang karena sinyal buruk. */
export async function enqueue(userId: number, event: NewEvent): Promise<void> {
  await db.queue.add({
    client_id: crypto.randomUUID(),
    user_id: userId,
    device_at: new Date().toISOString(),
    error: null,
    ...event,
    reason: event.reason ?? null,
  })
}

let running: Promise<boolean> | null = null

/**
 * Mengirim antrean ke server. Mengembalikan true bila ada yang terkirim.
 * Aman dipanggil berkali-kali: server mengenali client_id yang sudah pernah diterima.
 */
export function flush(userId: number): Promise<boolean> {
  running ??= withLock(() => send(userId)).finally(() => {
    running = null
  })
  return running
}

/** Mencegah dua tab mengirim antrean yang sama secara bersamaan. */
function withLock(task: () => Promise<boolean>): Promise<boolean> {
  return navigator.locks ? navigator.locks.request('jejak-kerja-antrean', task) : task()
}

async function send(userId: number): Promise<boolean> {
  const waiting = (await db.queue.where('user_id').equals(userId).sortBy('order')).filter((event) => event.error === null)
  let changed = false

  for (const [employmentId, events] of Map.groupBy(waiting, (event) => event.employment_id)) {
    for (let start = 0; start < events.length; start += BATCH_SIZE) {
      const batch = events.slice(start, start + BATCH_SIZE)
      try {
        const { results } = await api<{ results: SyncResult[] }>('POST', `/api/employments/${employmentId}/events`, {
          events: batch.map(({ client_id, shift_id, type, payload, reason, device_at }) => ({ client_id, shift_id, type, payload, reason, device_at })),
        })
        await applyResults(results)
        changed = true
      } catch (error) {
        if (error instanceof ApiError && error.status === 422) {
          await db.queue.bulkUpdate(batch.map((event) => ({ key: event.order, changes: { error: error.message } })))
          changed = true
          continue
        }
        // Tidak tersambung, sesi habis, atau server bermasalah: antrean dibiarkan utuh untuk dicoba lagi.
        if (error instanceof OfflineError || error instanceof ApiError) return changed
        throw error
      }
    }
  }

  return changed
}

async function applyResults(results: SyncResult[]): Promise<void> {
  await db.transaction('rw', db.queue, async () => {
    for (const result of results) {
      const match = db.queue.where('client_id').equals(result.client_id)
      await (result.accepted ? match.delete() : match.modify({ error: result.error ?? 'Ditolak server.' }))
    }
  })
}
