import { z } from 'zod'
import { transition } from '../../../../../shared/operations'
import { changeVisit } from '../../../../domain/visits'
import { operationsApi } from '../../../../services/operations'

export default operationsApi('visits', async (event, tx, actor) =>
  changeVisit(tx, actor, z.uuid().parse(getRouterParam(event, 'job')), transition.parse(await readBody(event))))
