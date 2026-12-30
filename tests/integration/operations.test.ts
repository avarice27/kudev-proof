import { randomUUID } from 'node:crypto'
import { inArray, eq } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { connect, type Database } from '../../server/db/connect'
import { membership, photo, user, visitEvent, workspace } from '../../server/db/schema'
import { directory, saveRecord } from '../../server/domain/directory'
import { appendTemplate, changeVisit, createVisit, listVisits, visitDetail } from '../../server/domain/visits'
import type { Actor } from '../../server/domain/workspaces'
import { catalogQuery, visitQuery, type Change } from '../../shared/operations'

const workspaceId = randomUUID()
const manager: Actor = { workspaceId, userId: randomUUID(), role: 'manager' }
const tech: Actor = { workspaceId, userId: randomUUID(), role: 'technician' }
const other = { ...tech, userId: randomUUID() }
const foreign = { ...manager, workspaceId: randomUUID() }
const ids = [workspaceId, foreign.workspaceId]
const users = [manager.userId, tech.userId, other.userId]
const base = { archived: false, detail: '' }
let db: Database

beforeAll(async () => {
  db = await connect('test')
  await migrate(db, { migrationsFolder: 'server/db/migrations' })
  await db.insert(workspace).values(ids.map(id => ({ id, name: 'Demo', slug: id })))
  await db.insert(user).values(users.map(id => ({ id, name: 'Demo', email: id + '@example.test' })))
  await db.insert(membership).values([manager, tech, other, foreign])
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

it('bounds pages, escapes wildcard searches and isolates archived records', async () => {
  const record = { ...base, kind: 'client' as const, name: 'Office%' }
  const first = await saveRecord(db, workspaceId, record)
  for (let index = 0; index < 10; index++) await saveRecord(db, workspaceId, { ...record, name: 'Office' + index })
  const query = catalogQuery.parse({ kind: 'client', search: 'office' })
  expect((await directory(db, workspaceId, query)).more).toBe(true)
  expect((await directory(db, workspaceId, { ...query, page: 2 })).rows).toHaveLength(1)
  expect((await directory(db, foreign.workspaceId, query)).rows).toHaveLength(0)
  await expect(saveRecord(db, foreign.workspaceId, { ...record, ...first })).rejects.toMatchObject({ status: 404 })
  await saveRecord(db, workspaceId, { ...record, ...first, archived: true })
  expect((await directory(db, workspaceId, { ...query, search: '%' })).rows).toHaveLength(0)
  expect((await directory(db, workspaceId, { ...query, archived: 'yes' })).rows).toHaveLength(1)
})

it('pins templates, serializes competing drafts and validates the correction loop', async () => {
  const client = await saveRecord(db, workspaceId, { ...base, kind: 'client', name: 'Maple' })
  const site = await saveRecord(db, workspaceId, { ...base, kind: 'site', name: 'West', parent: client.id })
  const record = { ...base, kind: 'unit' as const, parent: site.id, name: 'AC-01' }
  const unit = await saveRecord(db, workspaceId, record)
  const template = await appendTemplate(db, manager, { version: 0, title: 'AC', checks: ['drain'], requireNotes: false })
  const plannedAt = '2026-01-01T18:00:00Z'
  const input = { siteId: site.id, unitIds: [unit.id], templateId: template.id, plannedAt }
  await expect(createVisit(db, foreign, input)).rejects.toMatchObject({ status: 404 })
  const { id } = await db.transaction(tx => createVisit(tx, manager, input))
  await appendTemplate(db, manager, { ...template.config, checks: ['filter'] })
  await expect(appendTemplate(db, manager, template.config)).rejects.toMatchObject({ status: 409 })
  await saveRecord(db, workspaceId, { ...record, ...unit, archived: true })
  await expect(createVisit(db, manager, input)).rejects.toMatchObject({ status: 404 })
  const initial = await visitDetail(db, manager, id)
  expect(initial.state).toBe('draft')
  expect(initial.config.version).toBe(1)
  const change = (actor: Actor, body: Change) => db.transaction(tx => changeVisit(tx, actor, id, body))
  const assign = { action: 'assign' as const, lock: 1, technician: tech.userId }
  await expect(change(tech, assign)).rejects.toMatchObject({ status: 403 })
  await expect(change(manager, { ...assign, technician: manager.userId })).rejects.toMatchObject({ status: 404 })
  await change(manager, assign)
  const query = visitQuery.parse({ date: '2026-01-02', state: 'assigned', search: 'West' })
  expect((await listVisits(db, tech, query)).rows).toMatchObject([{ total: 1, completed: 0, issues: 0 }])
  expect((await listVisits(db, other, query)).rows).toHaveLength(0)
  await expect(visitDetail(db, foreign, id)).rejects.toMatchObject({ status: 404 })
  await expect(visitDetail(db, other, id)).rejects.toMatchObject({ status: 404 })
  const capture = initial.units[0]!.capture
  for (const phase of ['before', 'after'] as const) {
    await db.insert(photo).values({
      workspaceId, visitId: id, unitId: unit.id, actorId: tech.userId, phase, lock: 2,
      mime: 'image/jpeg', originalSize: 1, expires: new Date(), data: Buffer.from([1]), active: true,
    })
  }
  const draft = { units: [capture], arrival: plannedAt, completion: plannedAt }
  const save = { action: 'save' as const, lock: 2, draft }
  await expect(change(other, save)).rejects.toMatchObject({ status: 404 })
  await expect(change(tech, { ...save, draft: { ...draft, units: [] } })).rejects.toMatchObject({ status: 422 })
  const writers = await Promise.allSettled([change(tech, save), change(tech, save)])
  expect(writers.filter(result => result.status === 'fulfilled')).toHaveLength(1)
  expect(writers.find(result => result.status === 'rejected')?.reason).toMatchObject({ status: 409 })
  const submit = { action: 'submit' as const, lock: 3, draft }
  await expect(change(tech, submit)).rejects.toMatchObject({ status: 422 })
  capture.answers.drain = { result: 'na', reason: '' }
  await expect(change(tech, submit)).rejects.toMatchObject({ status: 422 })
  capture.answers.drain = { result: 'issue', reason: 'Blocked' }
  await expect(change(tech, submit)).rejects.toMatchObject({ status: 422 })
  capture.followUp = 'Flush'
  await change(tech, submit)
  expect((await listVisits(db, manager, { ...query, state: 'submitted' })).rows)
    .toMatchObject([{ total: 1, completed: 1, issues: 1 }])
  await expect(change(tech, { ...save, lock: 4 })).rejects.toMatchObject({ status: 409 })
  await change(manager, { action: 'return', lock: 4, reason: 'Clarify' })
  expect((await visitDetail(db, tech, id)).reason).toBe('Clarify')
  await change(tech, { ...save, lock: 5 })
  await change(tech, { ...submit, lock: 6 })
  await change(manager, { action: 'cancel', lock: 7 })
  await expect(change(manager, { ...assign, lock: 8 })).rejects.toMatchObject({ status: 409 })
  expect(await db.select().from(visitEvent).where(eq(visitEvent.visitId, id))).toHaveLength(8)
})
