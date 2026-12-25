import { z } from 'zod'
import { visitDetail } from '../../../../domain/visits'
import { operationsApi } from '../../../../services/operations'

export default operationsApi('visits', async (event, tx, actor) =>
  visitDetail(tx, actor, z.uuid().parse(getRouterParam(event, 'job'))))
