import { isIP } from 'node:net'
import { getCookie, getHeader, getRequestIP, getRequestURL, type H3Event } from 'h3'
import { guestCookie } from './guest'

// The private pilot uses one process. Keep only counters for the current minute.
function minuteBudget(limit: number) {
  const requests = new Map<string, number>()
  let start = Date.now()
  return (key: string) => {
    if (Date.now() - start >= 60000) {
      start = Date.now()
      requests.clear()
    }
    const count = requests.get(key) ?? 0
    if (count >= limit || (!count && requests.size >= 4096)) return false
    requests.set(key, count + 1)
    return true
  }
}

const staffWrite = minuteBudget(120)
const exchange = minuteBudget(30)
const anonymous = minuteBudget(60)
const guestTraffic = minuteBudget(300)
export const guestSessionBudget = minuteBudget(120)

function clientAddress(event: H3Event) {
  const peer = getRequestIP(event) ?? 'unknown'
  // The private staging proxy must overwrite this header and connect over loopback.
  if (process.env.APP_ENV === 'staging' && process.env.TRUST_LOOPBACK_PROXY === 'true'
    && (peer === '127.0.0.1' || peer === '::1' || peer === '::ffff:127.0.0.1')) {
    const address = getHeader(event, 'x-real-ip')
    if (address && isIP(address)) return address
  }
  return peer
}

export function withinBudget(event: H3Event) {
  const path = getRequestURL(event).pathname
  const address = clientAddress(event)
  if (path === '/api/guest/exchange' || path === '/api/guest/exchange/') return exchange(address)
  if (path.startsWith('/api/guest')) {
    return getCookie(event, guestCookie) ? guestTraffic(address) : anonymous(address)
  }
  return event.method === 'GET' || staffWrite(address)
}
