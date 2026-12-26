import { productionConfig } from '../services/production'

export default defineEventHandler(event => {
  if (process.env.APP_ENV !== 'production' && process.env.VERCEL_ENV !== 'production') return
  setResponseHeaders(event, { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' })
  try {
    if (process.env.VERCEL !== '1' || process.env.VERCEL_ENV !== 'production') {
      throw new Error('Production deployment required')
    }
    const config = productionConfig()
    if (getHeader(event, 'host') !== new URL(config.APP_BASE_URL).host) {
      setResponseStatus(event, 404)
      return { statusCode: 404 }
    }
    event.context.production = true
  } catch {
    setResponseStatus(event, 503)
    return { statusCode: 503 }
  }
})
