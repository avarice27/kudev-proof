import { randomUUID } from 'node:crypto'
import { eq, inArray } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import sharp from 'sharp'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { connect, type Database } from '../../server/db/connect'
import { membership, plan, user, workspace } from '../../server/db/schema'
import { saveRecord } from '../../server/domain/directory'
import { appendTemplate, changeVisit, createVisit, visitDetail } from '../../server/domain/visits'
import { finishPhoto, normalize, readPhoto, reservePhoto } from '../../server/domain/photos'
import { download, history, preview, publish } from '../../server/domain/reports'
import type { Actor } from '../../server/domain/workspaces'
import type { Store } from '../../server/services/auth'

const workspaceId = randomUUID()
const manager: Actor = { workspaceId, userId: randomUUID(), role: 'manager' }
const tech: Actor = { workspaceId, userId: randomUUID(), role: 'technician' }
const foreign = { ...manager, workspaceId: randomUUID() }
const ids = [workspaceId, foreign.workspaceId]
const users = [manager.userId, tech.userId]
let db: Database
const transact = <T>(run: (tx: Store, actor: Actor) => Promise<T>) => db.transaction(tx => run(tx, manager))
let visitId: string
let unitId: string
beforeAll(async () => {
  db = await connect('test')
  await migrate(db, { migrationsFolder: 'server/db/migrations' })
  await db.insert(workspace).values(ids.map(id => ({ id, name: 'Demo', slug: id })))
  await db.insert(user).values(users.map(id => ({ id, name: 'Demo', email: id + '@example.test' })))
  await db.insert(membership).values([manager, tech, foreign])
  await db.insert(plan).values({ workspaceId, validUntil: new Date(Date.now() + 86400000), reportLimit: 3, byteLimit: 100 })
  const base = { archived: false, detail: '' }
  const client = await saveRecord(db, workspaceId, { ...base, kind: 'client', name: 'Maple' })
  const site = await saveRecord(db, workspaceId, { ...base, kind: 'site', name: 'Office', parent: client.id })
  unitId = (await saveRecord(db, workspaceId, { ...base, kind: 'unit', parent: site.id, name: 'AC-01' })).id
  const template = await appendTemplate(db, manager, { version: 0, title: 'AC', checks: ['drain'], requireNotes: false })
  visitId = (await createVisit(db, manager, {
    siteId: site.id, unitIds: [unitId], templateId: template.id, plannedAt: new Date().toISOString(),
  })).id
  await transact(tx => changeVisit(tx, manager, visitId, { action: 'assign', lock: 1, technician: tech.userId }))
})
afterAll(async () => {
  if (!db) return
  try {
    await db.delete(workspace).where(inArray(workspace.id, ids))
    await db.delete(user).where(inArray(user.id, users))
  } finally {
    await db.$client.end()
  }
})

it('requires verified pairs, enforces quotas and publishes one stable artifact across failures and concurrent retries', async () => {
  const source = await sharp({ create: { width: 100, height: 100, channels: 3, background: 'teal' } }).png().toBuffer()
  const jpeg = await normalize(source, 'image/png')
  const input = { visitId, unitId, phase: 'before' as const, mime: 'image/png' as const, bytes: source.length, lock: 2 }
  await expect(reservePhoto(db, tech, input)).rejects.toMatchObject({ status: 402 })
  await db.update(plan).set({ byteLimit: 5000000 }).where(eq(plan.workspaceId, workspaceId))
  await expect(reservePhoto(db, tech, { ...input, unitId: randomUUID() })).rejects.toMatchObject({ status: 404 })
  const before = await db.transaction(tx => reservePhoto(tx, tech, input))
  await expect(readPhoto(db, manager, before)).rejects.toMatchObject({ status: 404 })
  await expect(finishPhoto(db, manager, before, jpeg)).rejects.toMatchObject({ status: 403 })
  await db.transaction(tx => finishPhoto(tx, tech, before, jpeg))
  expect(await readPhoto(db, manager, before)).toEqual(jpeg)
  await expect(readPhoto(db, foreign, before)).rejects.toMatchObject({ status: 404 })
  const capture = (await visitDetail(db, tech, visitId)).units[0]!.capture
  capture.answers.drain = { result: 'ok', reason: '' }
  const draft = { units: [capture], arrival: new Date().toISOString(), completion: new Date().toISOString() }
  await expect(changeVisit(db, tech, visitId, { action: 'submit', lock: 3, draft })).rejects.toMatchObject({ status: 422 })
  const after = await reservePhoto(db, tech, { ...input, phase: 'after', lock: 3 })
  await db.transaction(tx => finishPhoto(tx, tech, after, jpeg))
  await db.transaction(tx => changeVisit(tx, tech, visitId, { action: 'submit', lock: 4, draft }))
  const settings = { visitId, locale: 'id' as const, lock: 5, title: 'BAST', summary: true }
  const { approval } = await preview(db, manager, settings)
  await expect(preview(db, tech, settings)).rejects.toMatchObject({ status: 403 })
  await expect(publish(transact, settings, 'stale')).rejects.toMatchObject({ status: 409 })
  await expect(publish(transact, settings, approval, async () => { throw new Error('render') })).rejects.toThrow('render')
  expect((await visitDetail(db, manager, visitId)).state).toBe('submitted')
  expect(await history(db, manager, visitId)).toHaveLength(0)
  const [first, retry] = await Promise.all([publish(transact, settings, approval), publish(transact, settings, approval)])
  expect(first.id).toBe(retry.id)
  const original = await download(db, manager, first.id)
  expect(original.number).toBe('KP-000001')
  expect(original.data.subarray(0, 4).toString()).toBe('%PDF')
  await expect(download(db, foreign, first.id)).rejects.toMatchObject({ status: 404 })
  await appendTemplate(db, manager, { version: 1, title: 'Edited', checks: ['filter'], requireNotes: true })
  expect((await download(db, manager, retry.id)).data.equals(original.data)).toBe(true)
  expect(await history(db, manager, visitId)).toHaveLength(1)
}, 20000)
