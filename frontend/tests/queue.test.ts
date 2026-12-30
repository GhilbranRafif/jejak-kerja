import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../src/lib/db'
import { currentShift } from '../src/lib/open-shift'
import { enqueue, flush, type NewEvent } from '../src/lib/queue'
import type { Employment } from '../src/lib/types'

const clockIn = (shift: string): NewEvent => ({
  employment_id: 7, shift_id: shift, type: 'clocked_in', payload: { start_at: '2026-11-04T01:00:00Z' },
})
const clockOut = (shift: string): NewEvent => ({
  employment_id: 7, shift_id: shift, type: 'clocked_out', payload: { end_at: '2026-11-04T10:00:00Z', break_minutes: 60 },
})
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })

describe('antrean offline', () => {
  const fetchMock = vi.fn<(path: string, init: RequestInit) => Promise<Response>>()

  beforeEach(async () => {
    await db.queue.clear()
    document.cookie = 'XSRF-TOKEN=uji'
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('menahan catatan saat offline lalu mengirim berurutan', async () => {
    await enqueue(1, clockIn('a'))
    await enqueue(1, clockOut('a'))
    fetchMock.mockRejectedValueOnce(new TypeError('offline'))
    expect(await flush(1)).toBe(false)
    expect(await db.queue.count()).toBe(2)

    fetchMock.mockImplementationOnce(async (_path, init) => {
      const { events } = JSON.parse(init.body as string)
      expect(events.map((event: { type: string }) => event.type)).toEqual(['clocked_in', 'clocked_out'])
      return reply(200, { results: events.map((event: { client_id: string }) => ({ client_id: event.client_id, accepted: true, error: null })) })
    })
    expect(await flush(1)).toBe(true)
    expect(await db.queue.count()).toBe(0)
  })

  it('menyimpan alasan penolakan dan tidak mengirimnya lagi', async () => {
    await enqueue(1, clockIn('a'))
    const [event] = await db.queue.toArray()
    fetchMock.mockResolvedValueOnce(reply(200, { results: [{ client_id: event.client_id, accepted: false, error: 'Jam ini bertumpuk.' }] }))
    await flush(1)

    expect((await db.queue.toArray())[0].error).toBe('Jam ini bertumpuk.')
    await flush(1)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('tidak mengirim antrean milik akun lain dan tidak menghapusnya saat sesi habis', async () => {
    await enqueue(2, clockIn('a'))
    expect(await flush(1)).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()

    fetchMock.mockResolvedValueOnce(reply(401, {}))
    expect(await flush(2)).toBe(false)
    expect(await db.queue.count()).toBe(1)
  })

  it('menampilkan sif berjalan dari antrean', async () => {
    const employment = { id: 7, open_shift: null } as Employment
    await enqueue(1, clockIn('a'))
    expect(currentShift(employment, await db.queue.toArray())?.id).toBe('a')
    await enqueue(1, clockOut('a'))
    expect(currentShift(employment, await db.queue.toArray())).toBeNull()
  })
})
