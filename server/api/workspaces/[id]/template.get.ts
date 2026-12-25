import { latestTemplate } from '../../../domain/visits'
import { operationsApi } from '../../../services/operations'

export default operationsApi('management', async (event, tx, actor) =>
  latestTemplate(tx, actor.workspaceId))
