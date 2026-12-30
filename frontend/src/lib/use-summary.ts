import { useQuery } from '@tanstack/react-query'
import { cachedGet } from './api'
import type { Summary } from './types'

export const useSummary = (employmentId: number, range: { from: string; to: string }) =>
  useQuery({
    queryKey: ['summary', employmentId, range.from, range.to],
    queryFn: () => cachedGet<Summary>(`/api/employments/${employmentId}/summary?from=${range.from}&to=${range.to}`),
  })
