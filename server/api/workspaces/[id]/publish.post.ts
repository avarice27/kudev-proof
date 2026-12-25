import { z } from 'zod'
import { publishInput } from '../../../../shared/reports'
import { publish } from '../../../domain/reports'
import { memberApi } from '../../../services/operations'

export default memberApi('management', async (event, transact) => {
  const { settings, approval } = z.object({ settings: publishInput, approval: z.hash('sha256') }).parse(await readBody(event))
  return publish(transact, settings, approval)
})
