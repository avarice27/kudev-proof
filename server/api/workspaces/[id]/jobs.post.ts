import { newVisit } from '../../../../shared/operations'
import { createVisit } from '../../../domain/visits'
import { operationsApi } from '../../../services/operations'

export default operationsApi('management', async (event, tx, actor) =>
  createVisit(tx, actor, newVisit.parse(await readBody(event))))
