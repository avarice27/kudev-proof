import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { minPasswordLength } from '../../shared/access'
import type { Database } from '../db/connect'
import * as schema from '../db/schema'
import type { Deliver } from './mail'

export type Store = Pick<Database, 'select' | 'insert' | 'update' | 'delete' | 'transaction' | 'query'>

export function createAuth(db: Store, deliver: Deliver, origin: string, secret?: string) {
  if (!secret || secret.length < 32) throw new Error('Missing authentication secret')
  return betterAuth({
    secret,
    baseURL: origin,
    trustedOrigins: [origin],
    database: drizzleAdapter(db, { provider: 'pg', schema, transaction: true }),
    advanced: { database: { generateId: 'uuid' }, cookiePrefix: 'kudev' },
    telemetry: { enabled: false },
    logger: { disabled: true },
    emailAndPassword: {
      enabled: true,
      minPasswordLength,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, token }) => deliver(user.email, 'reset', token),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      sendVerificationEmail: ({ user, token }) => deliver(user.email, 'verify', token),
    },
  })
}
