import { getRequestURL, setResponseHeaders } from 'h3'

let windowStart = 0
let requests = 0

export default defineEventHandler(event => {
  const path = getRequestURL(event).pathname
  if (!path.startsWith('/api/') && !path.startsWith('/app') && !path.startsWith('/review')) return
  setResponseHeaders(event, {
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "base-uri 'none'; object-src 'none'; frame-ancestors 'self'; frame-src 'self' blob:; form-action 'self'",
  })
  if (path.startsWith('/api/guest')) {
    if (Date.now() - windowStart >= 60000) {
      windowStart = Date.now()
      requests = 0
    }
    if (++requests > 60) throw createError({ statusCode: 429 })
  }
})
