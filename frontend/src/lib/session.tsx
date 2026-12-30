import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { ApiError, api, cachedGet } from './api'
import { db, type QueuedEvent } from './db'
import { currentShift, type OpenShift } from './open-shift'
import { enqueue, flush, type NewEvent } from './queue'
import type { Employment, User } from './types'

const RETRY_EVERY_MS = 60_000

/** null berarti belum masuk. */
export function useUser() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await cachedGet<User>('/api/me')
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null
        throw error
      }
    },
    staleTime: 60_000,
  })
}

export function useSignOut() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      await api('POST', '/api/logout')
      await db.cache.clear()
    },
    onSuccess: () => {
      client.clear()
      client.setQueryData(['me'], null)
    },
  })
}

interface Workplace {
  user: User
  employment: Employment
  queue: QueuedEvent[]
  openShift: OpenShift | null
  record: (event: Omit<NewEvent, 'employment_id'>) => Promise<void>
  discard: (order: number) => Promise<void>
}

const WorkplaceContext = createContext<Workplace | null>(null)

/** Menyediakan pekerjaan aktif dan mengirim antrean setiap kali tersambung. */
export function WorkplaceProvider({ user, employment, children }: { user: User; employment: Employment; children: ReactNode }) {
  const client = useQueryClient()
  const stored = useLiveQuery(() => db.queue.where('user_id').equals(user.id).sortBy('order'), [user.id])
  const queue = useMemo(() => stored ?? [], [stored])

  const sync = useCallback(async () => {
    if (await flush(user.id)) await client.invalidateQueries()
  }, [client, user.id])

  useEffect(() => {
    void sync()
    window.addEventListener('online', sync)
    const timer = setInterval(sync, RETRY_EVERY_MS)
    return () => {
      window.removeEventListener('online', sync)
      clearInterval(timer)
    }
  }, [sync])

  const value = useMemo<Workplace>(() => ({
    user,
    employment,
    queue,
    openShift: currentShift(employment, queue),
    record: async (event) => {
      await enqueue(user.id, { ...event, employment_id: employment.id })
      await sync()
    },
    discard: async (order) => {
      await db.queue.delete(order)
    },
  }), [user, employment, queue, sync])

  return <WorkplaceContext value={value}>{children}</WorkplaceContext>
}

export function useWorkplace(): Workplace {
  const value = useContext(WorkplaceContext)
  if (!value) throw new Error('useWorkplace dipakai di luar WorkplaceProvider')
  return value
}
