import { z } from 'zod'
import { manageLink } from '../../../domain/guests'
import { operationsApi } from '../../../services/operations'

const command = z.object({
  reportId: z.uuid(), action: z.enum(['share', 'revoke', 'revise']), reason: z.string().trim().max(300).optional(),
}).strict()

export default operationsApi('management', async (event, tx, actor) => {
  const input = command.parse(await readBody(event))
  return manageLink(tx, actor, input.reportId, input.action, input.reason)
})
