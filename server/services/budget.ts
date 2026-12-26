import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'
import { lt, sql } from 'drizzle-orm'
import { getCookie, getHeader, getRequestIP, getRequestURL, type H3Event } from 'h3'
import { requestBudget } from '../db/schema'
import type { Store } from './auth'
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

const limits = { staffWrite: 120, exchange: 30, anonymous: 60, guestTraffic: 300, session: 120, auth: 15 }
type Bucket = keyof typeof limits
const localCounters = new Map<Bucket, ReturnType<typeof minuteBudget>>()

function localBudget(bucket: Bucket, key: string) {
  if (!localCounters.has(bucket)) localCounters.set(bucket, minuteBudget(limits[bucket]))
  return localCounters.get(bucket)!(key)
}

export const guestSessionBudget = (key: string) => localBudget('session', key)

// All production instances share one atomic counter per scope and pseudonymous client.
export async function consumeBudget(db: Store, bucket: Bucket, address: string) {
  const key = createHmac('sha256', process.env.BETTER_AUTH_SECRET!).update(bucket + ':' + address).digest('hex')
  const minute = Math.floor(Date.now() / 60000)
  const counters = requestBudget
  const updated = await db.insert(counters).values({ key, minute, used: 1 }).onConflictDoUpdate({
    target: counters.key,
    set: {
      minute: sql`greatest(${counters.minute}, ${minute})`,
      used: sql`case when ${counters.minute} < ${minute} then 1 else ${counters.used} + 1 end`,
    },
    setWhere: sql`${counters.minute} < ${minute} or ${counters.used} < ${limits[bucket]}`,
  }).returning({ used: counters.used })
  if (updated[0]?.used === 1) await db.delete(counters).where(lt(counters.minute, minute - 1))
  return updated.length === 1
}

function clientAddress(event: H3Event) {
  if (event.context.production) {
    const client = getRequestIP(event, { xForwardedFor: true })
    if (client && isIP(client)) return client
  }
  const peer = getRequestIP(event) ?? 'unknown'
  // The private staging proxy must overwrite this header and connect over loopback.
  if (process.env.APP_ENV === 'staging' && process.env.TRUST_LOOPBACK_PROXY === 'true'
    && (peer === '127.0.0.1' || peer === '::1' || peer === '::ffff:127.0.0.1')) {
    const address = getHeader(event, 'x-real-ip')
    if (address && isIP(address)) return address
  }
  return peer
}

function scope(event: H3Event): Bucket | undefined {
  const path = getRequestURL(event).pathname
  if (path === '/api/guest/exchange' || path === '/api/guest/exchange/') return 'exchange'
  if (path.startsWith('/api/guest')) {
    return getCookie(event, guestCookie) ? 'guestTraffic' : 'anonymous'
  }
  if (event.context.production && path.startsWith('/api/access/')) return 'auth'
  if (event.method !== 'GET') return 'staffWrite'
}

export function withinBudget(event: H3Event, db?: Store) {
  const bucket = scope(event)
  if (!bucket) return true
  const address = clientAddress(event)
  return db ? consumeBudget(db, bucket, address) : localBudget(bucket, address)
}
