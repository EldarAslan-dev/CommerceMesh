import axios from 'axios'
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

export interface SchemaParser<T> {
  safeParse: (data: unknown) => { success: true; data: T } | { success: false }
}

const client = axios.create({
  baseURL: '/api',
  timeout: 10_000,
  responseType: 'text',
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

async function request<T>(method: 'get' | 'post' | 'put', url: string,
  data: unknown, schema: SchemaParser<T>, { session, signal, params, headers }: Options): Promise<T> {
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
    return parsed.data
  } catch (error) {
    if (axios.isCancel(error)) throw new DOMException('Request cancelled', 'AbortError')
    if (!axios.isAxiosError(error)) throw error
    const status = error.response?.status ?? 0
    if (status === 401 && session) rejectSession(session.signal)
    throw new ApiError(status, error.response?.data, deadline(error.response?.headers['retry-after']))
  }
}

export function read<T>(url: string, schema: SchemaParser<T>, options: Options = {}) {
  return request('get', url, undefined, schema, options)
}

export function write<T>(method: 'post' | 'put', url: string, body: unknown,
  schema: SchemaParser<T>, options: Options = {}) {
  return request(method, url, body, schema, options)
}
