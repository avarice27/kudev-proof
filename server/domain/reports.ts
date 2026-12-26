import { isDeepStrictEqual } from 'node:util'
import { and, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm'
import { missingFields } from '../../shared/operations'
import { snapshotSchema, type PublishInput, type Snapshot } from '../../shared/reports'
import { guestLink, photo, plan, receipt, report, visit, visitEvent, workspace } from '../db/schema'
import type { Store } from '../services/auth'
import { renderPdf } from '../services/pdf'
import { hash, loadMedia, storeMedia } from '../services/media'
import { photoFields } from './photos'
import { requireCapacity } from './usage'
import { visitDetail } from './visits'
import { AccessError, type Actor } from './workspaces'

export { hash }

export async function lockVisit(db: Store, actor: Actor, id: string) {
  if (actor.role === 'technician') throw new AccessError(403)
  const [row] = await db.select().from(visit)
    .where(and(eq(visit.workspaceId, actor.workspaceId), eq(visit.id, id))).for('update')
  if (!row) throw new AccessError(404)
  return row
}

async function snapshotFor(db: Store, actor: Actor, settings: PublishInput) {
  const detail = await visitDetail(db, actor, settings.visitId)
  if (detail.lock !== settings.lock || detail.state !== 'submitted') throw new AccessError(409)
  if (!detail.arrival || !detail.completion || detail.completion < detail.arrival
    || detail.units.some(unit => missingFields(unit.capture, detail.config).length)) throw new AccessError(422)
  const [company] = await db.select().from(workspace).where(eq(workspace.id, actor.workspaceId))
  const [last] = await db.select({ revision: report.revision }).from(report).where(and(
    eq(report.workspaceId, actor.workspaceId), eq(report.visitId, detail.id), isNotNull(report.publishedAt),
  )).orderBy(desc(report.revision)).limit(1)
  return snapshotSchema.parse({
    version: 1, number: settings.locale === 'id' ? 'PRATINJAU' : 'PREVIEW', revision: (last?.revision ?? 0) + 1,
    company: company!.name, zone: company!.timeZone, client: detail.client, site: detail.site, address: detail.address,
    technician: detail.technician, arrival: detail.arrival.toISOString(), completion: detail.completion.toISOString(),
    settings, template: detail.config, units: detail.units,
  })
}

async function images(db: Store, workspaceId: string, snapshot: Snapshot) {
  const ids = snapshot.units.flatMap(unit => Object.values(unit.photos))
  const rows = await db.select(photoFields).from(photo).where(and(
    eq(photo.workspaceId, workspaceId), eq(photo.visitId, snapshot.settings.visitId), inArray(photo.id, ids),
  ))
  if (rows.length !== ids.length || rows.some(row => !row.data && !row.sha256)) throw new AccessError(422)
  const photos = new Map<string, Buffer>()
  for (let start = 0; start < rows.length; start += 6) {
    await Promise.all(rows.slice(start, start + 6).map(async row => {
      photos.set(row.id, await loadMedia('photo', row))
    }))
  }
  return photos
}

export async function preview(db: Store, actor: Actor, input: PublishInput) {
  if (actor.role === 'technician') throw new AccessError(403)
  const snapshot = await snapshotFor(db, actor, input)
  return { snapshot, photos: await images(db, actor.workspaceId, snapshot), approval: hash(JSON.stringify(snapshot)) }
}

const identity = { id: report.id, snapshot: report.snapshot, published: report.publishedAt }

// (workspace, visit, lock) is the idempotency key. A failed render can retry the same frozen reservation.
export async function reserveReport(db: Store, actor: Actor, input: PublishInput, approval: string) {
  const { workspaceId } = actor
  const { visitId, lock } = input
  const job = await lockVisit(db, actor, visitId)
  const [existing] = await db.select(identity).from(report).where(and(
    eq(report.workspaceId, workspaceId), eq(report.visitId, visitId), eq(report.lock, lock),
  ))
  if (existing && !isDeepStrictEqual(existing.snapshot.settings, input)) throw new AccessError(409)
  if (existing?.published) return { id: existing.id }
  if (job.lock !== lock || job.state !== 'submitted') throw new AccessError(409)
  const { sequence } = await requireCapacity(db, workspaceId, 0, true)
  const { snapshot, photos, approval: expected } = await preview(db, actor, input)
  if (expected !== approval) throw new AccessError(409)
  if (existing) {
    snapshot.number = existing.snapshot.number
    if (!isDeepStrictEqual(existing.snapshot, snapshot)) throw new AccessError(409)
    return { id: existing.id, snapshot, photos }
  }
  snapshot.number = 'KP-' + String(sequence + 1).padStart(6, '0')
  await db.update(plan).set({ sequence: sequence + 1 }).where(eq(plan.workspaceId, workspaceId))
  const [reserved] = await db.insert(report).values({
    workspaceId, visitId, lock, actorId: actor.userId, snapshot, revision: snapshot.revision, number: snapshot.number,
  }).returning({ id: report.id })
  return { id: reserved!.id, snapshot, photos }
}

export async function commitReport(db: Store, actor: Actor, id: string, input: PublishInput, artifact: Buffer) {
  const job = await lockVisit(db, actor, input.visitId)
  const { workspaceId } = actor
  const [reservation] = await db.select(identity).from(report).where(and(
    eq(report.workspaceId, workspaceId), eq(report.id, id), eq(report.visitId, job.id), eq(report.lock, input.lock),
  )).for('update')
  if (!reservation) throw new AccessError(404)
  if (reservation.published) return { id }
  if (job.lock !== input.lock || job.state !== 'submitted') throw new AccessError(409)
  await requireCapacity(db, workspaceId, artifact.length, true)
  const stored = await storeMedia('report', workspaceId, id, artifact)
  await db.update(report).set({
    artifact: stored.data, sha256: stored.sha256, publishedAt: new Date(), active: true, size: artifact.length,
  }).where(eq(report.id, id))
  await db.update(visit).set({ state: 'published', lock: job.lock + 1 }).where(eq(visit.id, job.id))
  await db.insert(visitEvent).values({
    workspaceId, visitId: job.id, actorId: actor.userId, action: 'publish', version: job.lock + 1,
  })
  return { id }
}

type Transaction = <T>(step: (tx: Store, actor: Actor) => Promise<T>) => Promise<T>
export async function publish(transact: Transaction, input: PublishInput, approval: string, render = renderPdf) {
  const pending = await transact((tx, actor) => reserveReport(tx, actor, input, approval))
  if (!pending.snapshot) return { id: pending.id }
  const artifact = await render(pending.snapshot, pending.photos)
  return transact((tx, actor) => commitReport(tx, actor, pending.id, input, artifact))
}

export async function history(db: Store, actor: Actor, visitId: string) {
  if (actor.role === 'technician') throw new AccessError(403)
  const rows = await db.select({
    id: report.id, number: report.number, revision: report.revision, sha256: report.sha256,
    publishedAt: report.publishedAt, active: report.active, decision: receipt.decision, decidedAt: receipt.decidedAt,
    expires: guestLink.expires,
  }).from(report).leftJoin(receipt, eq(receipt.reportId, report.id))
    .leftJoin(guestLink, and(eq(guestLink.reportId, report.id), isNull(guestLink.revoked)))
    .where(and(eq(report.workspaceId, actor.workspaceId), eq(report.visitId, visitId), isNotNull(report.publishedAt)))
    .orderBy(desc(report.revision))
  return rows.map(({ decision, decidedAt, ...row }) => ({
    ...row, receipt: decision ? { ...decision, decidedAt, sha256: row.sha256 } : null,
  }))
}

export const reportFields = {
  id: report.id, workspaceId: report.workspaceId, number: report.number,
  data: report.artifact, sha256: report.sha256, size: report.size,
}

export async function download(db: Store, actor: Actor, id: string) {
  if (actor.role === 'technician') throw new AccessError(403)
  const [row] = await db.select(reportFields).from(report)
    .where(and(eq(report.workspaceId, actor.workspaceId), eq(report.id, id), isNotNull(report.publishedAt)))
  if (!row) throw new AccessError(404)
  return { number: row.number, data: await loadMedia('report', row) }
}
