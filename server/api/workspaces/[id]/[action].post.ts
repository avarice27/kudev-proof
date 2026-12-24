import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { invitationInput, preferences } from '../../../../shared/access'
import { workspace } from '../../../db/schema'
import { issueInvite } from '../../../domain/invitations'
import { requireRole } from '../../../domain/workspaces'
import { currentUser, localApi } from '../../../services/context'
import { sandbox } from '../../../services/mail'

export default localApi(async (event, context) => {
  const user = await currentUser(event, context)
  const id = z.uuid().parse(getRouterParam(event, 'id'))
  const action = z.enum(['team', 'settings']).parse(getRouterParam(event, 'action'))
  const body: unknown = await readBody(event)
  await context.db.transaction(async tx => {
    await requireRole(tx, user.id, id, action)
    if (action === 'team') {
      const { email, role } = invitationInput.parse(body)
      await issueInvite(tx, sandbox, id, email, role)
    } else {
      await tx.update(workspace).set(preferences.parse(body)).where(eq(workspace.id, id))
    }
  })
  return { ok: true }
})
