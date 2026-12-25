import { getRouterParam, type H3Event } from 'h3'
import { z } from 'zod'
import { activeRole, AccessError, type Actor } from '../domain/workspaces'
import { currentUser, localApi } from './context'
import type { Store } from './auth'

export function operationsApi<T>(
  scope: 'management' | 'visits',
  run: (event: H3Event, tx: Store, actor: Actor) => Promise<T>,
) {
  return localApi(async (event, context) => {
    const { id: userId } = await currentUser(event, context)
    const workspaceId = z.uuid().parse(getRouterParam(event, 'id'))
    return context.db.transaction(async tx => {
      const role = await activeRole(tx, userId, workspaceId)
      if (scope === 'management' && role === 'technician') throw new AccessError(403)
      return run(event, tx, { workspaceId, userId, role })
    })
  })
}
