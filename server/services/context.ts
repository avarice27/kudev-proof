import { APIError } from 'better-auth/api'
import { defineEventHandler, getHeader, getRequestHeaders, send, setResponseHeaders, setResponseStatus, type H3Event } from 'h3'
import { ZodError } from 'zod'
import { connect } from '../db/connect'
import { AccessError } from '../domain/workspaces'
import { createAuth } from './auth'
import { appOrigin, deliver, trustedOrigin } from './mail'
import { stagingEnabled } from '../../shared/pilot'
import { withinBudget } from './budget'

async function initialize() {
  const origin = appOrigin()
  const db = await connect(process.env.APP_ENV === 'production' ? 'production' : stagingEnabled() ? 'staging' : 'local')
  return { db, origin, auth: createAuth(db, deliver, origin, process.env.BETTER_AUTH_SECRET) }
}

type Context = Awaited<ReturnType<typeof initialize>>
let context: Promise<Context> | undefined

// Nitro may override the cache policy on thrown 404s. Send a uniform private response instead.
function rejectRequest(event: H3Event, statusCode: number) {
  setResponseStatus(event, statusCode)
  return send(event, JSON.stringify({ statusCode }), 'application/json')
}

export function localApi<T>(handler: (event: H3Event, context: Context) => Promise<T>, binary = false) {
  return defineEventHandler(async event => {
    setResponseHeaders(event, { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
    if (!(import.meta.dev && process.env.APP_ENV === 'local') && !stagingEnabled() && !event.context.production) return rejectRequest(event, 404)
    if (event.method !== 'GET') {
      const type = binary ? 'application/octet-stream' : 'application/json'
      const length = Number(getHeader(event, 'content-length'))
      if (!Number.isSafeInteger(length) || length < 0 || length > (binary ? 5242880 : 262144)) {
        return rejectRequest(event, 413)
      }
      if (!trustedOrigin(getHeader(event, 'origin')) || getHeader(event, 'content-type')?.split(';')[0] !== type) {
        return rejectRequest(event, 403)
      }
    }
    try {
      context ??= initialize().catch(error => {
        context = undefined
        throw error
      })
      const services = await context
      if (!await withinBudget(event, event.context.production ? services.db : undefined)) return rejectRequest(event, 429)
      return await handler(event, services)
    } catch (error) {
      if (error instanceof AccessError) return rejectRequest(event, error.status)
      if ((error as { cause?: { code?: string } })?.cause?.code === '23505') return rejectRequest(event, 409)
      if (error instanceof ZodError || error instanceof SyntaxError) return rejectRequest(event, 422)
      if (error instanceof APIError) return rejectRequest(event, 400)
      return rejectRequest(event, 503)
    }
  })
}

export function sessionHeaders(event: H3Event) {
  return new Headers({ cookie: getRequestHeaders(event).cookie ?? '' })
}

export async function currentUser(event: H3Event, context: Context) {
  const session = await context.auth.api.getSession({ headers: sessionHeaders(event) })
  if (!session?.user.emailVerified) throw new AccessError(401)
  return session.user
}
