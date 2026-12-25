import { and, asc, eq, ilike, or, type SQL } from 'drizzle-orm'
import type { z } from 'zod'
import { type CatalogQuery, pageSize, type recordInput } from '../../shared/operations'
import { client, site, unit } from '../db/schema'
import type { Store } from '../services/auth'
import { AccessError } from './workspaces'

export function pageOf<T>(rows: T[]) {
  return { rows: rows.slice(0, pageSize), more: rows.length > pageSize }
}

export function searchText(text: string) {
  return '%' + text.replace(/[\\%_]/g, '\\$&') + '%'
}

export async function activeSite(db: Store, workspaceId: string, siteId: string) {
  const [row] = await db.select({ id: site.id }).from(site)
    .innerJoin(client, eq(site.clientId, client.id))
    .where(and(eq(site.workspaceId, workspaceId), eq(site.id, siteId),
      eq(client.archived, false), eq(site.archived, false))).for('share')
  if (!row) throw new AccessError(404)
}

async function parentScope(db: Store, workspaceId: string, kind: CatalogQuery['kind'], parent?: string): Promise<SQL | undefined> {
  if (kind === 'client') {
    if (parent) throw new AccessError(422)
    return
  }
  if (!parent) throw new AccessError(422)
  if (kind === 'unit') {
    await activeSite(db, workspaceId, parent)
    return eq(unit.siteId, parent)
  }
  const [row] = await db.select().from(client).where(and(
    eq(client.workspaceId, workspaceId), eq(client.id, parent), eq(client.archived, false),
  )).for('share')
  if (!row) throw new AccessError(404)
  return eq(site.clientId, parent)
}

export async function directory(db: Store, workspaceId: string, query: CatalogQuery) {
  const table = { client, site, unit }[query.kind]
  const parent = await parentScope(db, workspaceId, query.kind, query.parent)
  const term = searchText(query.search)
  const rows = await db.select({
    id: table.id, name: table.name, detail: table.detail, archived: table.archived,
  }).from(table).where(and(
    eq(table.workspaceId, workspaceId), parent, eq(table.archived, query.archived === 'yes'),
    or(ilike(table.name, term), ilike(table.detail, term)),
  )).orderBy(asc(table.name), asc(table.id)).offset((query.page - 1) * pageSize).limit(pageSize + 1)
  return pageOf(rows)
}

export async function saveRecord(db: Store, workspaceId: string, input: z.infer<typeof recordInput>) {
  const { kind, parent, id, name, detail, archived } = input
  const scope = await parentScope(db, workspaceId, kind, parent)
  const values = { name, detail, archived, workspaceId }
  if (id) {
    const table = { client, site, unit }[kind]
    const [updated] = await db.update(table).set({ name, detail, archived })
      .where(and(eq(table.workspaceId, workspaceId), eq(table.id, id), scope))
      .returning({ id: table.id })
    if (!updated) throw new AccessError(404)
    return updated
  }
  if (kind === 'client') return (await db.insert(client).values(values).returning({ id: client.id }))[0]!
  if (kind === 'site') return (await db.insert(site).values({ ...values, clientId: parent! }).returning({ id: site.id }))[0]!
  return (await db.insert(unit).values({ ...values, siteId: parent! }).returning({ id: unit.id }))[0]!
}
