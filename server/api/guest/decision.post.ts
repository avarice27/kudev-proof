import { decisionInput } from '../../../shared/reports'
import { decide } from '../../domain/guests'
import { localApi } from '../../services/context'
import { sessionFor } from '../../services/guest'

export default localApi(async (event, { db }) => {
  const input = decisionInput.parse(await readBody(event))
  return db.transaction(tx => decide(tx, sessionFor(event), input))
})
