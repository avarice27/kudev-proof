import { boolean, pgEnum, pgTable, primaryKey, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core'
import { roles, timeZones } from '../../shared/access'

const instant = (name: string) => timestamp(name, { withTimezone: true })
const audit = () => ({
  createdAt: instant('created_at').defaultNow().notNull(),
  updatedAt: instant('updated_at').defaultNow().notNull().$onUpdate(() => new Date()),
})
const id = () => uuid('id').defaultRandom().primaryKey()

export const user = pgTable('auth_user', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  ...audit(),
})
const userId = () => uuid('user_id').references(() => user.id, { onDelete: 'cascade' }).notNull()

export const session = pgTable('session', {
  id: id(),
  userId: userId(),
  token: text('token').notNull().unique(),
  expiresAt: instant('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  ...audit(),
})

export const account = pgTable('account', {
  id: id(),
  userId: userId(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  password: text('password'),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: instant('access_token_expires_at'),
  refreshTokenExpiresAt: instant('refresh_token_expires_at'),
  scope: text('scope'),
  ...audit(),
}, table => [unique().on(table.providerId, table.accountId)])

export const verification = pgTable('verification', {
  id: id(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: instant('expires_at').notNull(),
  ...audit(),
})

export const workspaceRole = pgEnum('workspace_role', roles)
export const workspaceZone = pgEnum('workspace_zone', timeZones)
export const language = pgEnum('language', ['id', 'en'])
export const workspace = pgTable('workspace', {
  id: id(),
  name: text('name').notNull(),
  slug: text('slug').unique().notNull(),
  locale: language('locale').default('id').notNull(),
  timeZone: workspaceZone('time_zone').default('Asia/Jakarta').notNull(),
  ...audit(),
})
const workspaceId = () => uuid('workspace_id').references(() => workspace.id, { onDelete: 'cascade' }).notNull()

export const membership = pgTable('membership', {
  workspaceId: workspaceId(),
  userId: userId(),
  role: workspaceRole('role').notNull(),
  active: boolean('active').default(true).notNull(),
}, table => [primaryKey({ columns: [table.workspaceId, table.userId] })])

export const invitation = pgTable('invitation', {
  id: id(),
  workspaceId: workspaceId(),
  email: text('email').notNull(),
  role: workspaceRole('role').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: instant('expires_at').notNull(),
  usedAt: instant('used_at'),
})
