import { boolean, foreignKey, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core'
import { states, type Capture, type Template } from '../../shared/operations'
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

const directoryFields = () => ({
  id: id(),
  workspaceId: workspaceId(),
  name: text('name').notNull(),
  detail: text('detail').notNull(),
  archived: boolean('archived').default(false).notNull(),
})
export const client = pgTable('client', directoryFields(), t => [unique().on(t.workspaceId, t.id)])
export const site = pgTable('site', {
  ...directoryFields(),
  clientId: uuid('client_id').notNull(),
}, t => [
  unique().on(t.workspaceId, t.id),
  foreignKey({ columns: [t.workspaceId, t.clientId], foreignColumns: [client.workspaceId, client.id] }),
])
export const unit = pgTable('unit', {
  ...directoryFields(),
  siteId: uuid('site_id').notNull(),
}, t => [
  unique().on(t.workspaceId, t.siteId, t.id),
  unique().on(t.workspaceId, t.siteId, t.name),
  foreignKey({ columns: [t.workspaceId, t.siteId], foreignColumns: [site.workspaceId, site.id] }),
])

// One append-only AC template series per workspace.
export const templateVersion = pgTable('template_version', {
  id: id(),
  workspaceId: workspaceId(),
  version: integer('version').notNull(),
  config: jsonb('config').$type<Template>().notNull(),
  createdBy: uuid('created_by').references(() => user.id),
  createdAt: instant('created_at').defaultNow().notNull(),
}, t => [unique().on(t.workspaceId, t.version), unique().on(t.workspaceId, t.id)])

export const visitState = pgEnum('visit_state', states)
export const visit = pgTable('visit', {
  id: id(),
  workspaceId: workspaceId(),
  siteId: uuid('site_id').notNull(),
  templateId: uuid('template_id').notNull(),
  assignedTo: uuid('assigned_to'),
  plannedAt: instant('planned_at').notNull(),
  arrival: instant('arrival'),
  completion: instant('completion'),
  state: visitState('state').default('draft').notNull(),
  lock: integer('lock_version').default(1).notNull(),
  ...audit(),
}, t => [
  unique().on(t.workspaceId, t.id),
  unique().on(t.workspaceId, t.id, t.siteId),
  index('visit_list').on(t.workspaceId, t.state, t.plannedAt),
  index('assigned_visits').on(t.workspaceId, t.assignedTo, t.plannedAt),
  foreignKey({ columns: [t.workspaceId, t.assignedTo], foreignColumns: [membership.workspaceId, membership.userId] }),
  foreignKey({ columns: [t.workspaceId, t.templateId], foreignColumns: [templateVersion.workspaceId, templateVersion.id] }),
  foreignKey({ columns: [t.workspaceId, t.siteId], foreignColumns: [site.workspaceId, site.id] }),
])

export const visitUnit = pgTable('visit_unit', {
  workspaceId: workspaceId(),
  visitId: uuid('visit_id').notNull(),
  siteId: uuid('site_id').notNull(),
  unitId: uuid('unit_id').notNull(),
  capture: jsonb('capture').$type<Capture>().notNull(),
}, t => [
  primaryKey({ columns: [t.workspaceId, t.visitId, t.unitId] }),
  foreignKey({ columns: [t.workspaceId, t.visitId, t.siteId], foreignColumns: [visit.workspaceId, visit.id, visit.siteId] }),
  foreignKey({ columns: [t.workspaceId, t.siteId, t.unitId], foreignColumns: [unit.workspaceId, unit.siteId, unit.id] }),
])
export const visitEvent = pgTable('visit_event', {
  id: id(),
  workspaceId: workspaceId(),
  visitId: uuid('visit_id').notNull(),
  actorId: uuid('actor_id').notNull().references(() => user.id),
  action: text('action').notNull(),
  reason: text('reason'),
  assignedTo: uuid('assigned_to').references(() => user.id),
  version: integer('version').notNull(),
  createdAt: instant('created_at').defaultNow().notNull(),
}, t => [
  unique().on(t.workspaceId, t.visitId, t.version),
  foreignKey({ columns: [t.workspaceId, t.visitId], foreignColumns: [visit.workspaceId, visit.id] }),
])
