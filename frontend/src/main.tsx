import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App'
import './index.css'
import { ApiError, OfflineError } from './lib/api'

const client: QueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Lapisan offline sendiri yang memutuskan memakai salinan tersimpan.
      networkMode: 'always',
      retry: (count, error) => !(error instanceof ApiError || error instanceof OfflineError) && count < 2,
    },
    mutations: { networkMode: 'always' },
  },
  mutationCache: new MutationCache({
    onError: (error) => {
      // Sesi habis di tengah jalan: periksa ulang siapa yang masuk.
      if (error instanceof ApiError && error.status === 401) void client.invalidateQueries({ queryKey: ['me'] })
    },
  }),
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
