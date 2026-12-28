import { randomBytes } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { and, eq, gt, isNull, lt } from 'drizzle-orm'
import type { Decision } from '../../shared/reports'
import { activity, guestLink, guestSession, receipt, report, visit, visitEvent } from '../db/schema'
import type { Store } from '../services/auth'
import { consumeBudget, guestSessionBudget } from '../services/budget'
import { hash, lockVisit } from './reports'
import { requireCapacity } from './usage'
import { AccessError, type Actor } from './workspaces'

const secret = () => randomBytes(32).toString('base64url')

export async function manageLink(db: Store, actor: Actor, reportId: string, action: 'share' | 'revoke' | 'revise', reason = '') {
  const { workspaceId, userId: actorId } = actor
  const [target] = await db.select({ visitId: report.visitId }).from(report)
    .where(and(eq(report.workspaceId, workspaceId), eq(report.id, reportId)))
  if (!target) throw new AccessError(404)
  const job = await lockVisit(db, actor, target.visitId)
  const [current] = await db.select({ id: report.id }).from(report).where(and(
    eq(report.workspaceId, workspaceId), eq(report.id, reportId), eq(report.active, true),
  )).for('update')
  if (!current || job.state !== 'published') throw new AccessError(409)
  await db.update(guestLink).set({ revoked: new Date() }).where(and(
    eq(guestLink.workspaceId, workspaceId), eq(guestLink.reportId, reportId), isNull(guestLink.revoked),
  ))
  await db.insert(activity).values({ workspaceId, actorId, action, reference: reportId })
  if (action === 'share') {
    await requireCapacity(db, workspaceId, 0)
    const token = secret()
    const expires = new Date(Date.now() + 7 * 86400000)
    await db.insert(guestLink).values({ workspaceId, reportId, actorId, digest: hash(token), expires })
    return { token, expires }
  }
  if (action === 'revise') {
    if (!reason.trim()) throw new AccessError(422)
    await db.update(report).set({ active: false }).where(eq(report.id, reportId))
    await db.update(visit).set({ state: 'changes_requested', lock: job.lock + 1 }).where(eq(visit.id, job.id))
    await db.insert(visitEvent).values({
      workspaceId, visitId: job.id, actorId, action: 'return', reason, version: job.lock + 1,
    })
  }
  return {}
}

export async function exchange(db: Store, token: string) {
  const [link] = await db.select({ id: guestLink.id, expires: guestLink.expires }).from(guestLink)
    .innerJoin(report, eq(guestLink.reportId, report.id))
    .where(and(eq(guestLink.digest, hash(token)), eq(report.active, true),
      isNull(guestLink.revoked), gt(guestLink.expires, new Date())))
  if (!link) throw new AccessError(404)
  const session = secret()
  await db.delete(guestSession).where(lt(guestSession.expires, new Date()))
  await db.insert(guestSession).values({
    linkId: link.id, digest: hash(session), expires: new Date(Math.min(link.expires.getTime(), Date.now() + 1800000)),
  })
  return session
}

export async function authorizeGuest(db: Store, session: string, expected?: string) {
  const digest = hash(session)
  const [grant] = await db.select({
    id: guestLink.id, reportId: guestLink.reportId, workspaceId: guestLink.workspaceId,
  }).from(guestSession).innerJoin(guestLink, eq(guestSession.linkId, guestLink.id))
    .where(and(eq(guestSession.digest, digest), gt(guestSession.expires, new Date())))
  if (!grant || (expected && expected !== grant.reportId)) throw new AccessError(404)
  const allowed = process.env.APP_ENV === 'production'
    ? await consumeBudget(db, 'session', digest)
    : guestSessionBudget(digest)
  if (!allowed) throw new AccessError(429)
  // Decisions, revisions and revocation take the same report lock before checking the live link.
  const [doc] = await db.select({
    id: report.id, snapshot: report.snapshot, sha256: report.sha256,
  }).from(report).where(and(eq(report.id, grant.reportId), eq(report.workspaceId, grant.workspaceId), eq(report.active, true)))
    .for('update')
  const [link] = await db.select({ id: guestLink.id }).from(guestLink)
    .where(and(eq(guestLink.id, grant.id), gt(guestLink.expires, new Date()), isNull(guestLink.revoked)))
  if (!doc?.sha256 || !link) throw new AccessError(404)
  const [previous] = await db.select().from(receipt).where(eq(receipt.reportId, doc.id))
  return {
    grant,
    review: {
      id: doc.id, snapshot: doc.snapshot, sha256: doc.sha256,
      receipt: previous ? { ...previous.decision, decidedAt: previous.decidedAt, sha256: previous.sha256 } : null,
    },
    previous,
  }
}

export async function decide(db: Store, session: string, decision: Decision) {
  const result = await db.transaction(async tx => {
    const { grant, review, previous } = await authorizeGuest(tx, session, decision.reportId)
    if (previous) return isDeepStrictEqual(previous.decision, decision) ? review : null
    const [saved] = await tx.insert(receipt).values({
      workspaceId: grant.workspaceId, reportId: grant.reportId, linkId: grant.id, decision, sha256: review.sha256,
    }).returning()
    return { ...review, receipt: { ...decision, decidedAt: saved!.decidedAt, sha256: review.sha256 } }
  })
  // Commit the session charge even when the existing receipt conflicts.
  if (!result) throw new AccessError(409)
  return result
}
