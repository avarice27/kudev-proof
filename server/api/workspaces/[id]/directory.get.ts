import { catalogQuery } from '../../../../shared/operations'
import { directory } from '../../../domain/directory'
import { operationsApi } from '../../../services/operations'

export default operationsApi('management', (event, tx, actor) =>
  directory(tx, actor.workspaceId, catalogQuery.parse(getQuery(event))))
