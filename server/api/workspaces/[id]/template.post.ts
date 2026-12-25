import { templateInput } from '../../../../shared/operations'
import { appendTemplate } from '../../../domain/visits'
import { operationsApi } from '../../../services/operations'

export default operationsApi('management', async (event, tx, actor) =>
  appendTemplate(tx, actor, templateInput.parse(await readBody(event))))
