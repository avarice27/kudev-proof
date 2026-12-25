import { recordInput } from '../../../../shared/operations'
import { saveRecord } from '../../../domain/directory'
import { operationsApi } from '../../../services/operations'

export default operationsApi('management', async (event, tx, actor) =>
  saveRecord(tx, actor.workspaceId, recordInput.parse(await readBody(event))))
