import { z } from 'zod'
import { history } from '../../../domain/reports'
import { operationsApi } from '../../../services/operations'

export default operationsApi('management', (event, db, actor) => history(db, actor, z.uuid().parse(getQuery(event).visitId)))
