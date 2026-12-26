import { getRequestURL, setResponseHeaders } from 'h3'

export default defineEventHandler(event => {
  const path = getRequestURL(event).pathname
  if (!event.context.production && !path.startsWith('/api/') && !path.startsWith('/app') && !path.startsWith('/review')) return
  setResponseHeaders(event, {
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "base-uri 'none'; object-src 'none'; frame-ancestors 'self'; frame-src 'self' blob:; form-action 'self'",
  })
})
