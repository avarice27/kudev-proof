import { usage } from '../../../domain/usage'
import { operationsApi } from '../../../services/operations'

export default operationsApi('management', async (_, db, actor) => usage(db, actor.workspaceId))
