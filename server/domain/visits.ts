import { and, desc, eq, gte, ilike, inArray, lt, or, sql } from 'drizzle-orm'
import type { z } from 'zod'
import {
  emptyCapture, missingFields, pageSize, timeError, toInstant,
  type Change, type newVisit, type Template, type visitQuery, type VisitState,
} from '../../shared/operations'
import { client, membership, photo, site, templateVersion, unit, user, visit, visitEvent, visitUnit, workspace } from '../db/schema'
import type { Store } from '../services/auth'
import { activeSite, pageOf, searchText } from './directory'
import { AccessError, type Actor } from './workspaces'

export async function latestTemplate(db: Store, workspaceId: string) {
  const [latest] = await db.select({ id: templateVersion.id, config: templateVersion.config })
    .from(templateVersion).where(eq(templateVersion.workspaceId, workspaceId))
    .orderBy(desc(templateVersion.version)).limit(1)
  return latest ?? null
}

export async function appendTemplate(db: Store, actor: Actor, input: Template) {
  const latest = await latestTemplate(db, actor.workspaceId)
  if ((latest?.config.version ?? 0) !== input.version) throw new AccessError(409)
  const version = input.version + 1
  const [created] = await db.insert(templateVersion).values({
    workspaceId: actor.workspaceId, createdBy: actor.userId, version, config: { ...input, version },
  }).onConflictDoNothing().returning({ id: templateVersion.id, config: templateVersion.config })
  if (!created) throw new AccessError(409)
  return created
}

export async function createVisit(db: Store, actor: Actor, input: z.infer<typeof newVisit>) {
  const { workspaceId } = actor
  const { siteId, unitIds, templateId, plannedAt } = input
  await activeSite(db, workspaceId, siteId)
  const [template] = await db.select().from(templateVersion).where(and(
    eq(templateVersion.workspaceId, workspaceId), eq(templateVersion.id, templateId),
  ))
  const units = await db.select({ id: unit.id }).from(unit).where(and(
    eq(unit.workspaceId, workspaceId), eq(unit.siteId, siteId), eq(unit.archived, false), inArray(unit.id, unitIds),
  )).for('share')
  if (!template || units.length !== unitIds.length) throw new AccessError(404)
  const [row] = await db.insert(visit).values({
    workspaceId, siteId, templateId, plannedAt: new Date(plannedAt),
  }).returning()
  if (!row) throw new AccessError(409)
  await db.insert(visitUnit).values(unitIds.map(unitId => ({
    workspaceId, siteId, visitId: row.id, unitId, capture: emptyCapture(unitId, template.config),
  })))
  await db.insert(visitEvent).values({ workspaceId, visitId: row.id, actorId: actor.userId, action: 'create', version: row.lock })
  return { id: row.id }
}

function visible(actor: Actor) {
  return and(eq(visit.workspaceId, actor.workspaceId),
    actor.role === 'technician' ? eq(visit.assignedTo, actor.userId) : undefined)
}

const summary = {
  id: visit.id, client: client.name, site: site.name, plannedAt: visit.plannedAt,
  state: visit.state, assignedTo: visit.assignedTo, technician: user.name, lock: visit.lock,
}

export async function listVisits(db: Store, actor: Actor, query: z.infer<typeof visitQuery>) {
  let range
  if (query.date) {
    const [company] = await db.select().from(workspace).where(eq(workspace.id, actor.workspaceId))
    const start = new Date(toInstant(query.date + 'T00:00', company!.timeZone))
    range = and(gte(visit.plannedAt, start), lt(visit.plannedAt, new Date(start.getTime() + 86400000)))
  }
  const search = searchText(query.search)
  const schedule = actor.role === 'technician' && query.date
  const rows = await db.select({ ...summary, config: templateVersion.config }).from(visit)
    .innerJoin(templateVersion, eq(visit.templateId, templateVersion.id))
    .innerJoin(site, eq(visit.siteId, site.id))
    .innerJoin(client, eq(site.clientId, client.id)).leftJoin(user, eq(visit.assignedTo, user.id))
    .where(and(visible(actor), range, query.state && eq(visit.state, query.state),
      or(ilike(site.name, search), ilike(client.name, search))))
    .orderBy(...(schedule
      ? [sql`case when ${visit.state} in ('in_progress', 'changes_requested') then 0 else 1 end`, visit.plannedAt, visit.id]
      : [desc(visit.plannedAt), visit.id]))
    .limit(pageSize + 1).offset((query.page - 1) * pageSize)
  const page = pageOf(rows)
  const ids = page.rows.map(row => row.id)
  if (!ids.length) return { rows: [], more: false }
  const units = await db.select({ visitId: visitUnit.visitId, capture: visitUnit.capture }).from(visitUnit)
    .where(and(eq(visitUnit.workspaceId, actor.workspaceId), inArray(visitUnit.visitId, ids)))
  const images = await db.select({ visitId: photo.visitId, unitId: photo.unitId, phase: photo.phase }).from(photo)
    .where(and(eq(photo.workspaceId, actor.workspaceId), inArray(photo.visitId, ids), eq(photo.active, true)))
  const uploaded = new Set(images.map(image => [image.visitId, image.unitId, image.phase].join('/')))
  return {
    more: page.more,
    rows: page.rows.map(({ config, ...row }) => {
      const captures = units.filter(unit => unit.visitId === row.id).map(unit => unit.capture)
      const issues = captures.filter(capture => config.checks.some(key => capture.answers[key]?.result === 'issue'))
      const completed = captures.filter(capture => !missingFields(capture, config).length
        && ['before', 'after'].every(phase => uploaded.has([row.id, capture.id, phase].join('/'))))
      return { ...row, total: captures.length, completed: completed.length, issues: issues.length }
    }),
  }
}

function technicians(workspaceId: string) {
  return and(eq(membership.workspaceId, workspaceId), eq(membership.active, true), eq(membership.role, 'technician'))
}

export async function visitDetail(db: Store, actor: Actor, id: string) {
  const [row] = await db.select({
    ...summary, config: templateVersion.config, arrival: visit.arrival, completion: visit.completion, address: site.detail,
  }).from(visit).innerJoin(site, eq(visit.siteId, site.id)).innerJoin(client, eq(site.clientId, client.id))
    .innerJoin(templateVersion, eq(visit.templateId, templateVersion.id)).leftJoin(user, eq(visit.assignedTo, user.id))
    .where(and(visible(actor), eq(visit.id, id))).for('share', { of: visit })
  if (!row) throw new AccessError(404)
  const units = await db.select({ name: unit.name, room: unit.detail, capture: visitUnit.capture })
    .from(visitUnit).innerJoin(unit, eq(unit.id, visitUnit.unitId))
    .where(and(eq(visitUnit.workspaceId, actor.workspaceId), eq(visitUnit.visitId, id))).orderBy(unit.name)
  const staff = actor.role === 'technician' ? [] : await db.select({ id: user.id, name: user.name })
    .from(membership).innerJoin(user, eq(user.id, membership.userId))
    .where(technicians(actor.workspaceId)).orderBy(user.name, user.id)
  const [lastReturn] = await db.select({ reason: visitEvent.reason }).from(visitEvent)
    .where(and(eq(visitEvent.workspaceId, actor.workspaceId), eq(visitEvent.visitId, id), eq(visitEvent.action, 'return')))
    .orderBy(desc(visitEvent.version)).limit(1)
  const images = await db.select({ id: photo.id, unit: photo.unitId, phase: photo.phase }).from(photo)
    .where(and(eq(photo.workspaceId, actor.workspaceId), eq(photo.visitId, id), eq(photo.active, true)))
  return {
    ...row, staff, reason: lastReturn?.reason,
    units: units.map(item => ({
      ...item,
      photos: Object.fromEntries(images.filter(image => image.unit === item.capture.id).map(image => [image.phase, image.id])),
    })),
  }
}

const allowed: Record<Change['action'], VisitState[]> = {
  assign: ['draft', 'assigned'],
  cancel: ['draft', 'assigned', 'in_progress', 'submitted', 'changes_requested'],
  return: ['submitted'],
  save: ['assigned', 'in_progress', 'changes_requested'],
  submit: ['in_progress'],
}

export async function changeVisit(db: Store, actor: Actor, id: string, change: Change) {
  const { action, lock } = change
  const capture = action === 'save' || action === 'submit'
  if (capture !== (actor.role === 'technician')) throw new AccessError(403)
  const scope = and(visible(actor), eq(visit.id, id))
  const [row] = await db.select().from(visit).where(scope).for('update')
  if (!row) throw new AccessError(404)
  if (row.lock !== lock || !allowed[action].includes(row.state)) throw new AccessError(409)
  const { workspaceId } = actor
  const update: Partial<typeof visit.$inferInsert> = { lock: lock + 1 }
  if (action === 'assign') {
    const [member] = await db.select().from(membership).where(and(
      technicians(workspaceId), eq(membership.userId, change.technician),
    )).for('share')
    if (!member) throw new AccessError(404)
    update.assignedTo = member.userId
    update.state = 'assigned'
  } else if (action === 'return') update.state = 'changes_requested'
  else if (action === 'cancel') update.state = 'cancelled'
  else {
    const { draft } = change
    const { config, units } = await visitDetail(db, actor, id)
    if (action === 'submit' && units.some(item => !item.photos.before || !item.photos.after)) throw new AccessError(422)
    const expected = new Set(units.map(item => item.capture.id))
    if (draft.units.length !== expected.size || (action === 'submit' && timeError(draft))) throw new AccessError(422)
    for (const item of draft.units) {
      if (!expected.delete(item.id) || Object.keys(item.answers).length !== config.checks.length
        || config.checks.some(key => !item.answers[key])
        || (action === 'submit' && missingFields(item, config).length)) throw new AccessError(422)
      await db.update(visitUnit).set({ capture: item }).where(and(
        eq(visitUnit.workspaceId, workspaceId), eq(visitUnit.visitId, id), eq(visitUnit.unitId, item.id),
      ))
    }
    update.arrival = draft.arrival && new Date(draft.arrival) || null
    update.completion = draft.completion && new Date(draft.completion) || null
    update.state = action === 'submit' ? 'submitted' : 'in_progress'
  }
  await db.update(visit).set(update).where(scope)
  await db.insert(visitEvent).values({
    workspaceId, visitId: id, actorId: actor.userId, action, version: lock + 1,
    assignedTo: update.assignedTo, reason: action === 'return' ? change.reason : null,
  })
  return { lock: lock + 1, state: update.state }
}
