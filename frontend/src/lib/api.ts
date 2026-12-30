import { db } from './db'

export class ApiError extends Error {
  readonly status: number
  readonly fields: Record<string, string>

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

/** Permintaan tidak sampai ke server: tidak ada internet atau server tidak bisa dihubungi. */
export class OfflineError extends Error {
  constructor() {
    super('Tidak ada sambungan internet. Coba lagi setelah tersambung.')
  }
}

const readCookie = (name: string) =>
  document.cookie.split('; ').find((item) => item.startsWith(`${name}=`))?.slice(name.length + 1)

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (method !== 'GET') {
    if (!readCookie('XSRF-TOKEN')) await request('GET', '/api/sanctum/csrf-cookie')
    headers['X-XSRF-TOKEN'] = decodeURIComponent(readCookie('XSRF-TOKEN') ?? '')
  }
  if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json'

  return request(method, path, headers, body)
}

async function request(method: string, path: string, headers: Record<string, string> = {}, body?: unknown) {
  try {
    return await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
    })
  } catch {
    throw new OfflineError()
  }
}

async function toError(response: Response): Promise<Error> {
  if ([502, 503, 504].includes(response.status)) return new OfflineError()
  const data = await response.json().catch(() => ({}))
  const fields = Object.fromEntries(
    Object.entries((data.errors ?? {}) as Record<string, string[]>).map(([key, messages]) => [key, messages[0]]),
  )
  const fallback: Record<number, string> = {
    401: 'Sesimu sudah berakhir. Silakan masuk lagi.',
    404: 'Data tidak ditemukan.',
    413: 'Berkas terlalu besar. Paling besar 5 MB.',
    429: 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.',
  }
  const message = Object.values(fields)[0] ?? fallback[response.status] ?? 'Server sedang bermasalah. Coba lagi sebentar lagi.'
  return new ApiError(response.status, message, fields)
}

export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let response = await send(method, path, body)
  if (response.status === 419) {
    // Token keamanan kedaluwarsa: ambil yang baru lalu ulangi sekali.
    await request('GET', '/api/sanctum/csrf-cookie')
    response = await send(method, path, body)
  }
  if (!response.ok) throw await toError(response)
  return (response.status === 204 ? undefined : await response.json()) as T
}

/** Membaca dari server, dan memakai salinan terakhir saat tidak ada internet. */
export async function cachedGet<T>(path: string): Promise<T> {
  try {
    const data = await api<T>('GET', path)
    await db.cache.put({ path, data })
    return data
  } catch (error) {
    if (error instanceof OfflineError) {
      const saved = await db.cache.get(path)
      if (saved) return saved.data as T
    }
    throw error
  }
}

export async function download(path: string, filename: string): Promise<void> {
  const response = await send('GET', path)
  if (!response.ok) throw await toError(response)
  const url = URL.createObjectURL(await response.blob())
  const link = Object.assign(document.createElement('a'), { href: url, download: filename })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Terjadi kesalahan. Coba lagi.')
