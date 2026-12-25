import { authorizeGuest } from '../../domain/guests'
import { localApi } from '../../services/context'
import { sessionFor } from '../../services/guest'

export default localApi(async (event, { db }) =>
  db.transaction(async tx => (await authorizeGuest(tx, sessionFor(event))).review))
