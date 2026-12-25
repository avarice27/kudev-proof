import { getRouterParam, type H3Event } from 'h3'
import { z } from 'zod'
import { activeRole, AccessError, type Actor } from '../domain/workspaces'
import { currentUser, localApi } from './context'
import type { Store } from './auth'

type Step<T> = (tx: Store, actor: Actor) => Promise<T>
export type Transact = <T>(step: Step<T>) => Promise<T>

export function memberApi<T>(
  scope: 'management' | 'visits',
  run: (event: H3Event, transact: Transact) => Promise<T>,
  binary = false,
) {
  return localApi(async (event, context) => {
    const { id: userId } = await currentUser(event, context)
    const workspaceId = z.uuid().parse(getRouterParam(event, 'id'))
    return run(event, step => context.db.transaction(async tx => {
      const role = await activeRole(tx, userId, workspaceId)
      if (scope === 'management' && role === 'technician') throw new AccessError(403)
      return step(tx, { workspaceId, userId, role })
    }))
  }, binary)
}

export function operationsApi<T>(
  scope: 'management' | 'visits',
  run: (event: H3Event, tx: Store, actor: Actor) => Promise<T>,
) {
  return memberApi(scope, (event, transact) => transact((tx, actor) => run(event, tx, actor)))
}
