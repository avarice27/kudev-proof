import { createHash, randomBytes } from 'node:crypto'
import { and, eq, gt, isNull, sql } from 'drizzle-orm'
import type { Role } from '../../shared/access'
import { invitation, membership, user, workspace } from '../db/schema'
import { createAuth, type Store } from '../services/auth'
import type { Deliver } from '../services/mail'
import { AccessError } from './workspaces'
import { usage } from './usage'

const digest = (token: string) => createHash('sha256').update(token).digest('hex')

export async function issueInvite(db: Store, deliver: Deliver, workspaceId: string, email: string, role: Role) {
  const token = randomBytes(32).toString('base64url')
  await db.insert(invitation).values({
    workspaceId, email, role, tokenHash: digest(token),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  })
  await deliver(email, 'invite', token)
}

export async function resendOwnerInvite(db: Store, deliver: Deliver, slug: string, name: string, email: string) {
  await db.transaction(async tx => {
    const [target] = await tx.select({ id: workspace.id }).from(workspace)
      .where(and(eq(workspace.slug, slug), eq(workspace.name, name))).for('update')
    if (!target) throw new AccessError(404)
    const prior = await tx.select().from(invitation)
      .where(and(eq(invitation.workspaceId, target.id), eq(invitation.role, 'owner'))).for('update')
    if (!prior.length || prior.some(row => row.email !== email || row.usedAt || row.expiresAt > new Date())) {
      throw new AccessError(409)
    }
    const [member] = await tx.select({ id: membership.userId }).from(membership)
      .where(eq(membership.workspaceId, target.id)).limit(1)
    if (member) throw new AccessError(409)
    await issueInvite(tx, deliver, target.id, email, 'owner')
  })
}

type Applicant = { name: string, password: string } | { userId: string, email: string }

export async function redeem(db: Store, token: string, applicant: Applicant, deliver: Deliver, origin: string, secret?: string) {
  return db.transaction(async tx => {
    const [invite] = await tx.update(invitation).set({ usedAt: sql`now()` })
      .where(and(eq(invitation.tokenHash, digest(token)), isNull(invitation.usedAt), gt(invitation.expiresAt, sql`now()`)))
      .returning()
    if (!invite) throw new AccessError(410)
    if (invite.role === 'technician') {
      const limits = await usage(tx, invite.workspaceId)
      if (limits && (limits.validUntil <= new Date() || limits.technicians >= limits.seats)) throw new AccessError(402)
    }

    let userId: string
    if ('userId' in applicant) {
      if (applicant.email !== invite.email) throw new AccessError(403)
      userId = applicant.userId
    } else {
      const existing = await tx.select({ id: user.id }).from(user).where(eq(user.email, invite.email))
      if (existing.length) throw new AccessError(409)
      // Better Auth can absorb mail hook failures. Keep delivery in the invite transaction.
      let verification: string | undefined
      const auth = createAuth(tx, async (_, kind, token) => {
        if (kind === 'verify') verification = token
      }, origin, secret)
      const created = await auth.api.signUpEmail({ body: { ...applicant, email: invite.email } })
      userId = created.user.id
      if (!verification) throw new AccessError(409)
      await deliver(invite.email, 'verify', verification)
    }
    await tx.insert(membership).values({ userId, workspaceId: invite.workspaceId, role: invite.role })
      .onConflictDoNothing()
  })
}
