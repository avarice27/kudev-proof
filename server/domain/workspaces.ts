import { and, eq } from 'drizzle-orm'
import { allows } from '../../shared/access'
import { membership, workspace } from '../db/schema'
import type { Store } from '../services/auth'

export class AccessError extends Error {
  constructor(readonly status: 401 | 403 | 404 | 409 | 410) {
    super('Request unavailable')
  }
}

export function listWorkspaces(db: Store, userId: string) {
  return db.select({
    id: workspace.id, name: workspace.name, role: membership.role,
    locale: workspace.locale, timeZone: workspace.timeZone,
  }).from(membership).innerJoin(workspace, eq(workspace.id, membership.workspaceId))
    .where(and(eq(membership.userId, userId), eq(membership.active, true)))
    .orderBy(workspace.name, workspace.id)
}

export async function requireRole(db: Store, userId: string, workspaceId: string, action: Parameters<typeof allows>[1]) {
  const [member] = await db.select({ role: membership.role }).from(membership)
    .where(and(eq(membership.userId, userId), eq(membership.workspaceId, workspaceId), eq(membership.active, true)))
    .for('share')
  if (!member) throw new AccessError(404)
  if (!allows(member.role, action)) throw new AccessError(403)
}
