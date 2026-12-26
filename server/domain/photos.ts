import { and, eq, gt, isNull } from 'drizzle-orm'
import sharp from 'sharp'
import { maxNormalized, type PhotoInput } from '../../shared/reports'
import { photo, visit, visitEvent, visitUnit } from '../db/schema'
import type { Store } from '../services/auth'
import { loadMedia, storeMedia } from '../services/media'
import { requireCapacity } from './usage'
import { AccessError, type Actor } from './workspaces'

export async function normalize(bytes: Buffer, mime: string) {
  try {
    const image = sharp(bytes, { limitInputPixels: 24000000, failOn: 'warning' })
    const meta = await image.metadata()
    if (!['jpeg', 'png', 'webp'].includes(meta.format) || mime !== 'image/' + meta.format || (meta.pages ?? 1) > 1) {
      throw new AccessError(422)
    }
    const jpeg = await image.rotate().resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: 'white' }).jpeg({ quality: 78 }).toBuffer()
    if (jpeg.length > maxNormalized) throw new AccessError(422)
    return jpeg
  } catch {
    throw new AccessError(422)
  }
}

async function editable(db: Store, actor: Actor, visitId: string, lock: number) {
  if (actor.role !== 'technician') throw new AccessError(403)
  const [row] = await db.select().from(visit).where(and(
    eq(visit.workspaceId, actor.workspaceId), eq(visit.id, visitId), eq(visit.assignedTo, actor.userId),
  )).for('update')
  if (!row) throw new AccessError(404)
  if (row.lock !== lock || !['assigned', 'in_progress', 'changes_requested'].includes(row.state)) throw new AccessError(409)
}

export async function reservePhoto(db: Store, actor: Actor, input: PhotoInput) {
  const { visitId, lock, unitId, phase, mime, bytes } = input
  const { workspaceId, userId } = actor
  await editable(db, actor, visitId, lock)
  const [unit] = await db.select().from(visitUnit).where(and(eq(visitUnit.workspaceId, workspaceId),
    eq(visitUnit.visitId, visitId), eq(visitUnit.unitId, unitId)))
  if (!unit) throw new AccessError(404)
  await requireCapacity(db, workspaceId, maxNormalized)
  const [result] = await db.insert(photo).values({
    workspaceId, actorId: userId, visitId, unitId, lock, phase, mime, originalSize: bytes,
    expires: new Date(Date.now() + 300000),
  }).returning({ id: photo.id })
  return result!.id
}

export async function pendingPhoto(db: Store, actor: Actor, id: string) {
  if (actor.role !== 'technician') throw new AccessError(403)
  const [row] = await db.select().from(photo).where(and(eq(photo.workspaceId, actor.workspaceId),
    eq(photo.actorId, actor.userId), eq(photo.id, id), isNull(photo.data), isNull(photo.sha256), gt(photo.expires, new Date())))
  if (!row) throw new AccessError(404)
  await editable(db, actor, row.visitId, row.lock)
  return row
}

export async function finishPhoto(db: Store, actor: Actor, id: string, jpeg: Buffer) {
  const { workspaceId, visitId, unitId, phase, lock } = await pendingPhoto(db, actor, id)
  await requireCapacity(db, workspaceId, 0)
  await db.update(photo).set({ active: false }).where(and(eq(photo.workspaceId, workspaceId),
    eq(photo.visitId, visitId), eq(photo.unitId, unitId), eq(photo.phase, phase), eq(photo.active, true)))
  const stored = await storeMedia('photo', workspaceId, id, jpeg)
  await db.update(photo).set({ ...stored, size: jpeg.length, active: true }).where(eq(photo.id, id))
  await db.update(visit).set({ lock: lock + 1, state: 'in_progress' }).where(eq(visit.id, visitId))
  await db.insert(visitEvent).values({ workspaceId, visitId, actorId: actor.userId, action: 'photo', version: lock + 1 })
  return { id, lock: lock + 1 }
}

export const photoFields = { id: photo.id, workspaceId: photo.workspaceId, sha256: photo.sha256, data: photo.data, size: photo.size }

export async function readPhoto(db: Store, actor: Actor, id: string) {
  const [row] = await db.select(photoFields).from(photo).innerJoin(visit, eq(photo.visitId, visit.id))
    .where(and(eq(photo.workspaceId, actor.workspaceId), eq(photo.id, id), eq(photo.active, true),
      actor.role === 'technician' ? eq(visit.assignedTo, actor.userId) : undefined))
  if (!row) throw new AccessError(404)
  return loadMedia('photo', row)
}
