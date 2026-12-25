import { visitQuery } from '../../../../shared/operations'
import { listVisits } from '../../../domain/visits'
import { operationsApi } from '../../../services/operations'

export default operationsApi('visits', async (event, tx, actor) =>
  listVisits(tx, actor, visitQuery.parse(getQuery(event))))
