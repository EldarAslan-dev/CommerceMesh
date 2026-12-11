import axios from 'axios'
import type { z } from 'zod'
import type { Session } from '@/types/auth'
import { ApiError } from './errors'
import { readJson, writeJson } from './json'
import { rejectSession } from './sessionRejection'

interface Options {
  session?: Session | null
  signal?: AbortSignal
  params?: Record<string, string | number | undefined>
  headers?: Record<string, string>
}

const client = axios.create({ baseURL: '/api', timeout: 10_000, responseType: 'text',
  transformRequest: [writeJson],
  transformResponse: [value => {
    if (typeof value !== 'string' || !value.trim()) return undefined
    try { return readJson(value) } catch { return undefined }
  }],
})
function deadline(value: unknown) {
  if (typeof value !== 'string') return undefined
  const result = /^\d+$/.test(value) ? Date.now() + Number(value) * 1000 : Date.parse(value)
  return Number.isFinite(result) ? result : undefined
}

async function request<T extends z.ZodType>(method: 'get' | 'post' | 'put', url: string,
  data: unknown, schema: T, { session, signal, params, headers }: Options) {
  const cancel = session && signal ? AbortSignal.any([session.signal, signal]) : session?.signal ?? signal
  try {
    const response = await client.request<unknown>({
      method, url, params, data, signal: cancel, allowAbsoluteUrls: false,
      headers: {
        ...(method !== 'get' && { 'Content-Type': 'application/json' }),
        ...(session && { Authorization: `Bearer ${session.accessToken}` }),
        ...headers,
      },
    })
    const parsed = schema.safeParse(response.data)
    if (!parsed.success) throw new ApiError(502)
    return parsed.data as z.output<T>
  } catch (error) {
    if (axios.isCancel(error)) throw new DOMException('Request cancelled', 'AbortError')
    if (!axios.isAxiosError(error)) throw error
    const status = error.response?.status ?? 0
    if (status === 401 && session) rejectSession(session.signal)
    throw new ApiError(status, error.response?.data, deadline(error.response?.headers['retry-after']))
  }
}

export function read<T extends z.ZodType>(url: string, schema: T, options: Options = {}) {
  return request('get', url, undefined, schema, options)
}

export function write<T extends z.ZodType>(method: 'post' | 'put', url: string, body: unknown,
  schema: T, options: Options = {}) {
  return request(method, url, body, schema, options)
}
