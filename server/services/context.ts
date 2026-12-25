import { APIError } from 'better-auth/api'
import { createError, defineEventHandler, getHeader, getRequestHeaders, setResponseHeaders, type H3Event } from 'h3'
import { ZodError } from 'zod'
import { connect } from '../db/connect'
import { AccessError } from '../domain/workspaces'
import { createAuth } from './auth'
import { localOrigin, sandbox } from './mail'

async function initialize() {
  const origin = localOrigin()
  const db = await connect('local')
  return { db, origin, auth: createAuth(db, sandbox, origin, process.env.BETTER_AUTH_SECRET) }
}

type Context = Awaited<ReturnType<typeof initialize>>
let context: Promise<Context> | undefined
let windowStart = 0
let writes = 0

export function localApi<T>(handler: (event: H3Event, context: Context) => Promise<T>, binary = false) {
  return defineEventHandler(async event => {
    setResponseHeaders(event, { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
    if (!import.meta.dev || process.env.APP_ENV !== 'local') throw createError({ statusCode: 404 })
    if (event.method !== 'GET') {
      const type = binary ? 'application/octet-stream' : 'application/json'
      if (getHeader(event, 'origin') !== localOrigin() || getHeader(event, 'content-type')?.split(';')[0] !== type) {
        throw createError({ statusCode: 403 })
      }
      // A single loopback-only developer sandbox shares one request budget.
      if (Date.now() - windowStart >= 60000) {
        windowStart = Date.now()
        writes = 0
      }
      if (++writes > 120) throw createError({ statusCode: 429 })
    }
    try {
      context ??= initialize().catch(error => {
        context = undefined
        throw error
      })
      return await handler(event, await context)
    } catch (error) {
      if (error instanceof AccessError) throw createError({ statusCode: error.status })
      if ((error as { cause?: { code?: string } })?.cause?.code === '23505') throw createError({ statusCode: 409 })
      if (error instanceof ZodError || error instanceof SyntaxError) throw createError({ statusCode: 422 })
      if (error instanceof APIError) throw createError({ statusCode: 400 })
      throw createError({ statusCode: 503, statusMessage: 'Local service unavailable' })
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
