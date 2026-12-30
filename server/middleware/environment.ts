import { productionConfig } from '../services/production'

export default defineEventHandler(event => {
  if (process.env.APP_ENV !== 'production' && process.env.VERCEL_ENV !== 'production' && !process.env.NEON_FUNCTION_HOST_SUFFIX) return
  setResponseHeaders(event, { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' })
  try {
    const config = productionConfig()
    if (config.UPLOAD_MODE === 'r2' && (process.env.VERCEL !== '1' || process.env.VERCEL_ENV !== 'production')) {
      throw new Error('Production deployment required')
    }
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
