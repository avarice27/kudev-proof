import { randomBytes, randomUUID } from 'node:crypto'
import { eq, inArray } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { beforeAll, afterAll, expect, it } from 'vitest'
import { connect, type Database } from '../../server/db/connect'
import { invitation, membership, user, workspace } from '../../server/db/schema'
import { issueInvite, redeem, resendOwnerInvite } from '../../server/domain/invitations'
import { listWorkspaces, requireRole } from '../../server/domain/workspaces'
import { createAuth } from '../../server/services/auth'
import type { Deliver } from '../../server/services/mail'

const origin = 'http://localhost:3000'
const secret = randomBytes(32).toString('hex')
const password = randomBytes(5).toString('hex')
const first = randomUUID()
const second = randomUUID()
const email = first + '@example.test'
const applicant = { name: 'Demo Owner', password }
const inbox = new Map<string, string>()
const deliver: Deliver = async (_, kind, token) => { inbox.set(kind, token) }
let db: Database
let auth: ReturnType<typeof createAuth>

beforeAll(async () => {
  db = await connect('test')
  await migrate(db, { migrationsFolder: 'server/db/migrations' })
  auth = createAuth(db, deliver, origin, secret)
  await db.insert(workspace).values([first, second].map(id => ({ id, slug: id, name: 'Demo' })))
})

afterAll(async () => {
  if (!db) return
  try {
    await db.delete(workspace).where(inArray(workspace.id, [first, second]))
    await db.delete(user).where(eq(user.email, email))
  } finally {
    await db.$client.end()
  }
})

it('renews an expired first-owner invitation once for the original recipient', async () => {
  const id = randomUUID()
  await db.insert(workspace).values({ id, slug: id, name: 'Demo' })
  try {
    const resend = (recipient = email) => resendOwnerInvite(db, deliver, id, 'Demo', recipient)
    await expect(resend()).rejects.toMatchObject({ status: 409 })
    await issueInvite(db, deliver, id, email, 'owner')
    await expect(resend()).rejects.toMatchObject({ status: 409 })
    await db.update(invitation).set({ expiresAt: new Date(0) }).where(eq(invitation.workspaceId, id))
    await expect(resend('other@example.test')).rejects.toMatchObject({ status: 409 })
    const results = await Promise.allSettled([resend(), resend()])
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1)
    await db.update(invitation).set({ expiresAt: new Date(0), usedAt: new Date() }).where(eq(invitation.workspaceId, id))
    await expect(resend()).rejects.toMatchObject({ status: 409 })
  } finally {
    await db.delete(workspace).where(eq(workspace.id, id))
  }
})

it('rejects expired invitations and rolls back an interrupted registration', async () => {
  await issueInvite(db, deliver, first, email, 'technician')
  const token = inbox.get('invite')!
  const failed: Deliver = async () => { throw new Error('Sandbox unavailable') }
  await expect(redeem(db, token, applicant, failed, origin, secret)).rejects.toThrow()
  expect(await db.select().from(user).where(eq(user.email, email))).toHaveLength(0)
  await db.update(invitation).set({ expiresAt: new Date(0) }).where(eq(invitation.workspaceId, first))
  await expect(redeem(db, token, applicant, deliver, origin, secret)).rejects.toMatchObject({ status: 410 })
})

it('redeems once, verifies email, isolates tenants, resets the password and revokes sessions', async () => {
  await issueInvite(db, deliver, first, email, 'owner')
  const invite = inbox.get('invite')!
  const attempts = await Promise.allSettled([1, 2].map(() => redeem(db, invite, applicant, deliver, origin, secret)))
  expect(attempts.filter(result => result.status === 'fulfilled')).toHaveLength(1)
  await expect(redeem(db, invite, applicant, deliver, origin, secret)).rejects.toMatchObject({ status: 410 })
  const login = () => auth.api.signInEmail({ body: { email, password } })
  await expect(login()).rejects.toThrow()
  await auth.api.verifyEmail({ query: { token: inbox.get('verify')! } })
  const { user: owner, token } = await login()
  const visible = await listWorkspaces(db, owner.id)
  expect(visible.map(item => item.id)).toEqual([first])
  await requireRole(db, owner.id, first, 'team')
  await expect(requireRole(db, owner.id, second, 'team')).rejects.toMatchObject({ status: 404 })

  await issueInvite(db, deliver, second, email, 'technician')
  const next = inbox.get('invite')!
  const identity = { userId: owner.id, email }
  await expect(redeem(db, next, { ...identity, email: 'other@example.test' }, deliver, origin, secret))
    .rejects.toMatchObject({ status: 403 })
  await redeem(db, next, identity, deliver, origin, secret)
  await expect(requireRole(db, owner.id, second, 'settings')).rejects.toMatchObject({ status: 403 })
  await db.update(membership).set({ role: 'manager' }).where(eq(membership.workspaceId, second))
  await requireRole(db, owner.id, second, 'review')
  await expect(requireRole(db, owner.id, second, 'team')).rejects.toMatchObject({ status: 403 })
  await db.update(membership).set({ active: false }).where(eq(membership.workspaceId, second))
  expect(await listWorkspaces(db, owner.id)).toHaveLength(1)
  await expect(requireRole(db, owner.id, second, 'review')).rejects.toMatchObject({ status: 404 })

  const recovery = await auth.api.requestPasswordReset({ body: { email } })
  expect(await auth.api.requestPasswordReset({ body: { email: 'absent@example.test' } })).toEqual(recovery)
  const body = { token: inbox.get('reset')!, newPassword: randomBytes(5).toString('hex') }
  await expect(auth.api.resetPassword({ body: { ...body, newPassword: body.newPassword.slice(1) } })).rejects.toThrow()
  await auth.api.resetPassword({ body })
  await expect(auth.api.resetPassword({ body })).rejects.toThrow()
  await expect(login()).rejects.toThrow()
  expect(await db.query.session.findFirst({ where: (row, op) => op.eq(row.token, token) })).toBeUndefined()
  const renewed = await auth.api.signInEmail({ body: { email, password: body.newPassword } })
  expect(renewed.user.id).toEqual(owner.id)
}, 20000)
