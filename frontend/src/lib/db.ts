import { Dexie, type EntityTable } from 'dexie'
import type { EventPayload, EventType } from './types'

export interface QueuedEvent {
  /** Urutan masuk antrean; server harus menerima peristiwa dengan urutan yang sama. */
  order: number
  client_id: string
  user_id: number
  employment_id: number
  shift_id: string
  type: EventType
  payload: EventPayload
  reason: string | null
  device_at: string
  /** Terisi bila server menolak; menunggu keputusan pengguna. */
  error: string | null
}

export const db = new Dexie('jejak-kerja') as Dexie & {
  queue: EntityTable<QueuedEvent, 'order'>
  cache: EntityTable<{ path: string; data: unknown }, 'path'>
}

db.version(1).stores({
  queue: '++order, &client_id, user_id',
  cache: 'path',
})
