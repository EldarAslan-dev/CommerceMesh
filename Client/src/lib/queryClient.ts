import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './errors'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 25_000,
      retry: (attempt, error) => attempt < 2 && error instanceof ApiError &&
        (error.status === 0 || error.status === 429 || error.status >= 500),
      retryDelay: (attempt, error) => error instanceof ApiError && error.retryAt
        ? Math.max(1_000, error.retryAt - Date.now())
        : Math.min(1_000 * 2 ** attempt, 15_000),
    },
    mutations: { retry: false },
  },
})
