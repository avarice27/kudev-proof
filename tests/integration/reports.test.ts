import { randomUUID } from 'node:crypto'
import { eq, inArray } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import sharp from 'sharp'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { consumeBudget } from '../../server/services/budget'
import { connect, type Database } from '../../server/db/connect'
import { guestLink, membership, plan, user, workspace } from '../../server/db/schema'
import { authorizeGuest, decide, exchange, manageLink } from '../../server/domain/guests'
import { requireCapacity } from '../../server/domain/usage'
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

it('shares one atomic authentication limit across concurrent server instances', async () => {
  vi.stubEnv('BETTER_AUTH_SECRET', randomUUID())
  const second = await connect('test')
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now())
  try {
    const peer = randomUUID()
    const results = await Promise.all(Array.from({ length: 20 }, (_, index) =>
      consumeBudget(index % 2 ? db : second, 'auth', peer)))
    expect(results.filter(Boolean)).toHaveLength(15)
    expect(await consumeBudget(second, 'exchange', peer)).toBe(true)
    expect(await consumeBudget(second, 'auth', randomUUID())).toBe(true)
    clock.mockReturnValue(Date.now() + 60000)
    expect(await consumeBudget(second, 'auth', peer)).toBe(true)
  } finally {
    clock.mockRestore()
    vi.unstubAllEnvs()
    await second.$client.end()
  }
})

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
  await db.update(plan).set({ byteLimit: jpeg.length * 2 }).where(eq(plan.workspaceId, workspaceId))
  await expect(publish(transact, settings, approval)).rejects.toMatchObject({ status: 402 })
  await db.update(plan).set({ byteLimit: 5000000 }).where(eq(plan.workspaceId, workspaceId))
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
  await expect(manageLink(db, foreign, first.id, 'share')).rejects.toMatchObject({ status: 404 })
  await expect(manageLink(db, tech, first.id, 'share')).rejects.toMatchObject({ status: 403 })
  await expect(exchange(db, 'invalid')).rejects.toMatchObject({ status: 404 })
  const share = () => transact(tx => manageLink(tx, manager, first.id, 'share'))
  const expired = await share()
  const stale = await exchange(db, expired.token!)
  await db.update(guestLink).set({ expires: new Date(0) }).where(eq(guestLink.reportId, first.id))
  await expect(exchange(db, expired.token!)).rejects.toMatchObject({ status: 404 })
  await expect(authorizeGuest(db, stale)).rejects.toMatchObject({ status: 404 })
  const revoked = await share()
  const session = await exchange(db, revoked.token!)
  await transact(tx => manageLink(tx, manager, first.id, 'revoke'))
  await expect(authorizeGuest(db, session)).rejects.toMatchObject({ status: 404 })
  const link = await share()
  const a = await exchange(db, link.token!)
  const b = await exchange(db, link.token!)
  await expect(authorizeGuest(db, a, randomUUID())).rejects.toMatchObject({ status: 404 })
  const correction = {
    reportId: first.id, consent: true as const, name: 'Demo', role: '', note: 'Check drain',
    decision: 'correction_requested' as const,
  }
  const [left, right] = await Promise.all([a, b].map(key => decide(db, key, correction)))
  expect(left!.receipt).toEqual(right!.receipt)
  expect(left!.receipt?.sha256).toBe((await history(db, manager, visitId))[0]!.sha256)
  vi.stubEnv('APP_ENV', 'production')
  vi.stubEnv('BETTER_AUTH_SECRET', randomUUID())
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now())
  try {
    const conflict = { ...correction, decision: 'acknowledged' as const }
    for (let i = 0; i < 120; i++) {
      await expect(decide(db, b, conflict)).rejects.toMatchObject({ status: 409 })
    }
    await expect(decide(db, b, conflict)).rejects.toMatchObject({ status: 429 })
    expect((await decide(db, a, correction)).receipt).toEqual(left!.receipt)
  } finally {
    clock.mockRestore()
    vi.unstubAllEnvs()
  }
  await transact(tx => manageLink(tx, manager, first.id, 'revise', correction.note))
  await expect(authorizeGuest(db, a)).rejects.toMatchObject({ status: 404 })
  await db.transaction(tx => changeVisit(tx, tech, visitId, { action: 'save', lock: 7, draft }))
  await db.transaction(tx => changeVisit(tx, tech, visitId, { action: 'submit', lock: 8, draft }))
  const revised = { ...settings, lock: 9 }
  const second = await publish(transact, revised, (await preview(db, manager, revised)).approval)
  const fresh = await transact(tx => manageLink(tx, manager, second.id, 'share'))
  const guest = await exchange(db, fresh.token!)
  await decide(db, guest, { ...correction, reportId: second.id, decision: 'acknowledged', note: '' })
  expect(await history(db, manager, visitId)).toMatchObject([
    { revision: 2, active: true, receipt: { decision: 'acknowledged' } },
    { revision: 1, active: false, receipt: { decision: 'correction_requested' } },
  ])
  expect((await download(db, manager, first.id)).data.equals(original.data)).toBe(true)
  await db.update(plan).set({ reportLimit: 2 }).where(eq(plan.workspaceId, workspaceId))
  await expect(transact(tx => requireCapacity(tx, workspaceId, 0, true))).rejects.toMatchObject({ status: 402 })
}, 20000)
