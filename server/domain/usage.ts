import { and, count, eq, gt, gte, isNotNull, isNull, sum } from 'drizzle-orm'
import { maxNormalized } from '../../shared/reports'
import { membership, photo, plan, report } from '../db/schema'
import { tiers } from '../../shared/pilot'
import type { Store } from '../services/auth'
import { AccessError } from './workspaces'

// Serialize each workspace's reservations. Actual bytes include replaced photos and all revisions.
export async function usage(db: Store, workspaceId: string) {
  const [limits] = await db.select().from(plan).where(eq(plan.workspaceId, workspaceId)).for('update')
  if (!limits) return null
  const period = new Date()
  period.setUTCDate(1)
  period.setUTCHours(0, 0, 0, 0)
  const [images] = await db.select({ size: sum(photo.size) }).from(photo).where(eq(photo.workspaceId, workspaceId))
  const [pending] = await db.select({ total: count() }).from(photo).where(and(
    eq(photo.workspaceId, workspaceId), isNull(photo.data), isNull(photo.sha256), gt(photo.expires, new Date()),
  ))
  const [documents] = await db.select({ size: sum(report.size) }).from(report).where(eq(report.workspaceId, workspaceId))
  const [monthly] = await db.select({ total: count() }).from(report).where(and(
    eq(report.workspaceId, workspaceId), isNotNull(report.publishedAt),
    limits.tier === 'trial' ? undefined : gte(report.publishedAt, period),
  ))
  const [staff] = await db.select({ total: count() }).from(membership).where(and(
    eq(membership.workspaceId, workspaceId), eq(membership.role, 'technician'), eq(membership.active, true),
  ))
  return {
    seats: tiers[limits.tier].seats, technicians: staff!.total,
    ...limits, bytes: Number(images?.size) + Number(documents?.size),
    reserved: pending!.total * maxNormalized, published: monthly!.total,
  }
}

export async function requireCapacity(db: Store, workspaceId: string, bytes: number, publishing = false) {
  const current = await usage(db, workspaceId)
  if (!current || current.validUntil <= new Date() || current.bytes + current.reserved + bytes > current.byteLimit
    || (publishing && current.published >= current.reportLimit)) throw new AccessError(402)
  return current
}
