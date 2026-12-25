import { photoInput } from '../../../../shared/reports'
import { reservePhoto } from '../../../domain/photos'
import { operationsApi } from '../../../services/operations'
import { quarantine } from '../../../services/quarantine'

export default operationsApi('visits', async (event, tx, actor) => {
  const input = photoInput.parse(await readBody(event))
  const id = await reservePhoto(tx, actor, input)
  return { id, put: await quarantine()?.sign(id, input.mime, input.bytes) }
})
